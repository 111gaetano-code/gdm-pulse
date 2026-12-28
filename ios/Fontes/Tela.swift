import SwiftUI
import UIKit
import WebKit

/// A tela é a mesma página do app web, guardada dentro do app. Funciona sem internet.
final class Ponte: NSObject, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    weak var web: WKWebView?
    private var motor: Motor { .shared }

    func recado(_ json: String) { DispatchQueue.main.async { self.web?.evaluateJavaScript("window.gdmNative&&gdmNative(\(json))", completionHandler: nil) } }

    func carrega() {
        guard let u = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web") else { return }
        web?.loadFileURL(u, allowingReadAccessTo: u.deletingLastPathComponent())
    }

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { carrega() }

    func userContentController(_ c: WKUserContentController, didReceive msg: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        let fim: (Any?, String?) -> Void = { r, e in DispatchQueue.main.async { e == nil ? replyHandler(r ?? NSNull(), nil) : replyHandler(nil, e) } }
        guard let t = msg.body as? String, let a = (try? JSONSerialization.jsonObject(with: Data(t.utf8))) as? [Any], let op = a.first as? String else { fim(nil, "pedido inválido"); return }
        func s(_ i: Int) -> String { i < a.count ? (a[i] as? String ?? "") : "" }
        switch op {
        case "cmd":
            motor.pede(s(1), Motor.json(Array(a.dropFirst(2)))) { r, e in fim(r, e) }
        case "share":
            partilha(s(1), s(2)); fim(nil, nil)
        case "awake":
            UIApplication.shared.isIdleTimerDisabled = (a.count > 1 ? a[1] as? Bool : nil) ?? false; fim(nil, nil)
        case "toque":
            DispatchQueue.main.async { UIImpactFeedbackGenerator(style: .light).impactOccurred() }; fim(nil, nil)
        case "pronta":
            motor.visivel(UIApplication.shared.applicationState == .active); fim(nil, nil)
        default:
            let m = motor, x = s(1), y = s(2), z = s(3)
            m.q.async {
                let c = m.cofre
                switch op {
                case "get": fim(c.texto(x, y).flatMap { $0.isEmpty ? nil : $0 }, nil)
                case "put": c.grava(x, y, Data(z.utf8)) ? fim(nil, nil) : fim(nil, "o iPhone não gravou")
                case "getB64": fim(c.dados("hours", x)?.base64EncodedString(), nil)
                case "putB64": (Data(base64Encoded: y).map { c.grava("hours", x, $0) } ?? false) ? fim(nil, nil) : fim(nil, "o iPhone não gravou")
                case "del": c.apaga(x, y); fim(nil, nil)
                case "keys": fim(Motor.json(c.chaves(x)), nil)
                case "all": fim("[" + c.chaves(x).compactMap { c.texto(x, $0) }.filter { !$0.isEmpty }.joined(separator: ",") + "]", nil)
                default: fim(nil, "não conheço \(op)")
                }
            }
        }
    }

    private func partilha(_ nome: String, _ texto: String) {
        let u = FileManager.default.temporaryDirectory.appendingPathComponent(nome)
        guard (try? Data(texto.utf8).write(to: u)) != nil, let w = web, var topo = w.window?.rootViewController else { return }
        while let x = topo.presentedViewController { topo = x }
        let v = UIActivityViewController(activityItems: [u], applicationActivities: nil)
        v.popoverPresentationController?.sourceView = w
        v.popoverPresentationController?.sourceRect = CGRect(x: w.bounds.midX, y: w.bounds.midY, width: 1, height: 1)
        topo.present(v, animated: true)
    }
}

struct Tela: UIViewRepresentable {
    func makeCoordinator() -> Ponte { Ponte() }

    func makeUIView(context: Context) -> WKWebView {
        let c = WKWebViewConfiguration()
        c.userContentController.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: "gdm")
        let a = ProcessInfo.processInfo.arguments
        if let i = a.firstIndex(of: "-aba"), i + 1 < a.count {
            let aba = a[i + 1].filter { $0.isLetter }
            c.userContentController.addUserScript(WKUserScript(source: "window.GDM_ABA='\(aba)'", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        let w = WKWebView(frame: .zero, configuration: c)
        w.scrollView.contentInsetAdjustmentBehavior = .never
        w.scrollView.showsVerticalScrollIndicator = false
        w.allowsLinkPreview = false
        w.isOpaque = false
        w.backgroundColor = UIColor { $0.userInterfaceStyle == .dark ? UIColor(red: 0.075, green: 0.027, blue: 0.086, alpha: 1) : UIColor(red: 0.969, green: 0.945, blue: 0.965, alpha: 1) }
        w.navigationDelegate = context.coordinator
        if #available(iOS 16.4, *) { w.isInspectable = true }
        context.coordinator.web = w
        Motor.shared.tela = context.coordinator
        context.coordinator.carrega()
        return w
    }

    func updateUIView(_ w: WKWebView, context: Context) {}
}
