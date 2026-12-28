// F-16 en el escritorio del Mac: una ventana sin bordes detrás de los iconos que muestra la escena 3D del sitio.
// Se detiene sola cuando otra ventana la tapa por completo y, si se quiere, con batería.
import AppKit
import IOKit.ps
import ServiceManagement
import UniformTypeIdentifiers
import WebKit

let es = Locale.preferredLanguages.first?.hasPrefix("es") ?? false
func t(_ a: String, _ b: String) -> String { es ? a : b }
let prefs = UserDefaults.standard

final class Site: NSObject, WKURLSchemeHandler {
    let root = Bundle.main.resourceURL!.appendingPathComponent("site").standardizedFileURL
    let types = ["js": "text/javascript", "mjs": "text/javascript", "css": "text/css", "html": "text/html", "json": "application/json", "wasm": "application/wasm", "glb": "model/gltf-binary", "webp": "image/webp", "svg": "image/svg+xml", "woff2": "font/woff2", "hdr": "application/octet-stream", "txt": "text/plain"]
    func webView(_ w: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var f = root.appendingPathComponent(url.path).standardizedFileURL
        if f.hasDirectoryPath || url.absoluteString.split(separator: "?")[0].hasSuffix("/") { f.appendPathComponent("index.html") } // URL.path pierde la barra final
        guard f.path.hasPrefix(root.path + "/"), let d = try? Data(contentsOf: f, options: .mappedIfSafe) else {
            task.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!); task.didFinish(); return
        }
        let mime = types[f.pathExtension.lowercased()] ?? "application/octet-stream"
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": mime, "Content-Length": "\(d.count)"])!)
        task.didReceive(d); task.didFinish()
    }
    func webView(_ w: WKWebView, stop task: WKURLSchemeTask) {}
}

struct Livery { let id, title, iso3: String }

final class App: NSObject, NSApplicationDelegate, NSMenuDelegate, WKScriptMessageHandler {
    var windows: [NSWindow] = []; var status: NSStatusItem!; var list: [Livery] = []; var paused = false; var hourly: Timer?
    let site = Site()

    func applicationDidFinishLaunching(_ n: Notification) {
        prefs.register(defaults: ["livery": "standard_gray", "scene": "sky", "battery": true, "all": false, "rotate": false])
        status = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        status.button?.image = NSImage(systemSymbolName: "airplane", accessibilityDescription: "F-16"); let m = NSMenu(); m.delegate = self; status.menu = m
        build()
        NotificationCenter.default.addObserver(self, selector: #selector(build), name: NSApplication.didChangeScreenParametersNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(sync), name: NSWindow.didChangeOcclusionStateNotification, object: nil)
        let me = Unmanaged.passUnretained(self).toOpaque()
        if let s = IOPSNotificationCreateRunLoopSource({ c in Unmanaged<App>.fromOpaque(c!).takeUnretainedValue().sync() }, me)?.takeRetainedValue() { CFRunLoopAddSource(CFRunLoopGetMain(), s, .defaultMode) }
        hourly = Timer.scheduledTimer(withTimeInterval: 3600, repeats: true) { [weak self] _ in if prefs.bool(forKey: "rotate") { self?.random() } }
    }

    @objc func build() {
        windows.forEach { $0.orderOut(nil) }; windows = []
        let screens = prefs.bool(forKey: "all") ? NSScreen.screens : [NSScreen.main ?? NSScreen.screens.first].compactMap { $0 }
        for s in screens {
            let c = WKWebViewConfiguration(); c.setURLSchemeHandler(site, forURLScheme: "f16"); c.userContentController.add(self, name: "f16")
            let v = WKWebView(frame: NSRect(origin: .zero, size: s.frame.size), configuration: c); v.autoresizingMask = [.width, .height]; v.underPageBackgroundColor = .black
            if prefs.bool(forKey: "debug") { v.isInspectable = true }
            let w = NSWindow(contentRect: s.frame, styleMask: .borderless, backing: .buffered, defer: false)
            w.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopWindow))); w.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle, .fullScreenNone]
            w.ignoresMouseEvents = true; w.isReleasedWhenClosed = false; w.backgroundColor = .black; w.contentView = v; w.setFrame(s.frame, display: true); w.orderFront(nil)
            v.load(URLRequest(url: URL(string: "f16://app/\(es ? "escritorio" : "en/desktop")/?librea=\(prefs.string(forKey: "livery")!)&escena=\(prefs.string(forKey: "scene")!)")!)); windows.append(w)
        }
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let a = m.body as? [[String: String]] else { return }
        list = a.compactMap { d in guard let i = d["id"], let n = d["title"], let c = d["iso3"] else { return nil }; return Livery(id: i, title: n, iso3: c) }
        NSLog("F-16: escena lista, %d libreas", list.count); sync(); if let p = prefs.string(forKey: "shot") { shoot(p) }
    }
    /// Diagnóstico: `f16 -shot /ruta/imagen.jpg` guarda un fotograma de la escena y anota si el fondo está a la vista.
    func shoot(_ path: String) {
        js("window.f16.pause(false)")
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [self] in
            guard let w = windows.first, let v = w.contentView as? WKWebView else { return }
            v.evaluateJavaScript("window.f16.still()") { r, e in
                if let u = r as? String, let d = Data(base64Encoded: String(u.split(separator: ",").last ?? "")) { try? d.write(to: URL(fileURLWithPath: path)) }
                NSLog("F-16: captura %@, visible %d, nivel %d, iconos %d", e?.localizedDescription ?? "lista", w.occlusionState.contains(.visible) ? 1 : 0, w.level.rawValue, Int(CGWindowLevelForKey(.desktopIconWindow))); NSApp.terminate(nil)
            }
        }
    }
    func js(_ s: String) { for w in windows { (w.contentView as? WKWebView)?.evaluateJavaScript("window.f16&&(\(s),0)") } }
    var onBattery: Bool { IOPSGetProvidingPowerSourceType(IOPSCopyPowerSourcesInfo().takeRetainedValue())?.takeUnretainedValue() as String? == kIOPSBatteryPowerValue }
    @objc func sync() {
        let hold = paused || (prefs.bool(forKey: "battery") && onBattery)
        for w in windows { let p = hold || !w.occlusionState.contains(.visible); (w.contentView as? WKWebView)?.evaluateJavaScript("window.f16&&(window.f16.pause(\(p)),0)") }
    }
    func use(_ id: String) { guard list.contains(where: { $0.id == id }) else { return }; prefs.set(id, forKey: "livery"); js("window.f16.livery('\(id)')") }

    func menuNeedsUpdate(_ m: NSMenu) {
        m.removeAllItems()
        func add(_ to: NSMenu, _ s: String, _ a: Selector?, _ on: Bool = false, _ r: Any? = nil) { let i = NSMenuItem(title: s, action: a, keyEquivalent: ""); i.target = self; i.state = on ? .on : .off; i.representedObject = r; to.addItem(i) }
        for (name, group) in [(t("Libreas de Estados Unidos", "United States liveries"), list.filter { $0.iso3 == "USA" }), (t("Libreas de otros países", "Other countries"), list.filter { $0.iso3 != "USA" }.sorted { $0.title.localizedCompare($1.title) == .orderedAscending })] {
            let sub = NSMenu(); for l in group { add(sub, l.title, #selector(pick(_:)), prefs.string(forKey: "livery") == l.id, l.id) }
            let i = NSMenuItem(title: name, action: nil, keyEquivalent: ""); i.submenu = sub; i.isEnabled = !group.isEmpty; m.addItem(i)
        }
        add(m, t("Otra librea al azar", "Random livery"), #selector(random)); add(m, t("Cambiar cada hora", "Change every hour"), #selector(flip(_:)), prefs.bool(forKey: "rotate"), "rotate"); m.addItem(.separator())
        add(m, t("En vuelo", "In flight"), #selector(scene(_:)), prefs.string(forKey: "scene") == "sky", "sky"); add(m, t("En el hangar", "In the hangar"), #selector(scene(_:)), prefs.string(forKey: "scene") == "hangar", "hangar"); m.addItem(.separator())
        add(m, paused ? t("Reanudar", "Resume") : t("Pausar", "Pause"), #selector(toggle)); add(m, t("Pausar con batería", "Pause on battery"), #selector(flip(_:)), prefs.bool(forKey: "battery"), "battery")
        add(m, t("En todas las pantallas", "On every display"), #selector(flip(_:)), prefs.bool(forKey: "all"), "all"); add(m, t("Abrir al iniciar sesión", "Open at login"), #selector(login), SMAppService.mainApp.status == .enabled); m.addItem(.separator())
        add(m, t("Quitar del escritorio", "Remove from desktop"), #selector(quit))
    }
    @objc func pick(_ i: NSMenuItem) { use(i.representedObject as! String) }
    @objc func random() { if let l = list.filter({ $0.id != prefs.string(forKey: "livery") }).randomElement() { use(l.id) } }
    @objc func scene(_ i: NSMenuItem) { let s = i.representedObject as! String; prefs.set(s, forKey: "scene"); js("window.f16.scene('\(s)')") }
    @objc func toggle() { paused.toggle(); sync() }
    @objc func flip(_ i: NSMenuItem) { let k = i.representedObject as! String; prefs.set(!prefs.bool(forKey: k), forKey: k); if k == "all" { build() } else { sync() } }
    @objc func login() {
        do { if SMAppService.mainApp.status == .enabled { try SMAppService.mainApp.unregister() } else { try SMAppService.mainApp.register() } }
        catch { let a = NSAlert(error: error); a.runModal() }
    }
    @objc func quit() { NSApp.terminate(nil) }
}

let app = NSApplication.shared; let delegate = App(); app.delegate = delegate; app.setActivationPolicy(.accessory); app.run()
