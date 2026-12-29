# ヘッドレス Edge を DevTools プロトコルで操作する小さな道具（要 websockets）
import asyncio, base64, json, os, pathlib, shutil, subprocess, tempfile, urllib.request
import websockets

EDGE = os.environ.get('TK_BROWSER') or r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
ROOT = pathlib.Path(__file__).resolve().parent.parent


class Page:
    def __init__(self, port=9339):
        self.port, self.n, self.logs = int(os.environ.get('TK_PORT') or port), 0, []   # TK_PORT: 同時に動かす別の作業とぶつけないとき

    async def __aenter__(self):
        self.profile = tempfile.mkdtemp(prefix="tankcdp")
        self.proc = subprocess.Popen([EDGE, "--headless=new", f"--remote-debugging-port={self.port}",
                                      f"--user-data-dir={self.profile}", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
                                      "--allow-file-access-from-files", "--mute-audio", *os.environ.get('TK_ARGS', '').split(), "about:blank"],
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(100):
            try:
                tabs = json.load(urllib.request.urlopen(f"http://127.0.0.1:{self.port}/json"))
                url = next(t["webSocketDebuggerUrl"] for t in tabs if t["type"] == "page")
                break
            except Exception:
                await asyncio.sleep(0.2)
        self.ws = await websockets.connect(url, max_size=None)
        await self.cmd("Runtime.enable")
        await self.cmd("Page.enable")
        return self

    async def __aexit__(self, *a):
        try:
            await self.cmd("Browser.close")
        except Exception:
            pass
        try:
            self.proc.wait(timeout=10)
        except Exception:
            self.proc.kill()
        shutil.rmtree(self.profile, ignore_errors=True)

    async def cmd(self, method, **params):
        self.n += 1
        mine = self.n
        await self.ws.send(json.dumps({"id": mine, "method": method, "params": params}))
        while True:
            m = json.loads(await asyncio.wait_for(self.ws.recv(), 600))
            if m.get("id") == mine:
                if "error" in m:
                    raise RuntimeError(f"{method}: {m['error']}")
                return m.get("result", {})
            if m.get("method") == "Runtime.exceptionThrown":
                d = m["params"]["exceptionDetails"]
                self.logs.append("EXCEPTION " + d.get("exception", {}).get("description", d.get("text", "")))
            if m.get("method") == "Runtime.consoleAPICalled" and m["params"]["type"] in ("error", "warning"):
                self.logs.append(m["params"]["type"] + " " + " ".join(str(x.get("value", x.get("description", ""))) for x in m["params"]["args"]))

    async def size(self, w, h, mobile=False, scale=1):
        await self.cmd("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=scale, mobile=mobile)
        await self.cmd("Emulation.setTouchEmulationEnabled", enabled=mobile, maxTouchPoints=5 if mobile else 1)

    async def goto(self, rel, wait=2.0):
        name, _, query = rel.partition("?")
        url = (ROOT / name).as_uri() + ("?" + query if query else "")
        await self.cmd("Page.navigate", url=url)
        await asyncio.sleep(wait)

    async def js(self, expr):
        r = await self.cmd("Runtime.evaluate", expression=expr, returnByValue=True, awaitPromise=True)
        if "exceptionDetails" in r:
            raise RuntimeError(r["exceptionDetails"].get("exception", {}).get("description", "js error"))
        return r["result"].get("value")

    async def shot(self, path):
        r = await self.cmd("Page.captureScreenshot", format="png")
        pathlib.Path(path).write_bytes(base64.b64decode(r["data"]))

    async def touch(self, kind, points):
        await self.cmd("Input.dispatchTouchEvent", type=kind, touchPoints=[{"x": x, "y": y, "id": i} for i, x, y in points])
