import SwiftUI
import UIKit
import UniformTypeIdentifiers
import WebKit

/// A tela é a mesma página do app web, guardada dentro do app. Funciona sem internet.
final class Ponte: NSObject, WKScriptMessageHandlerWithReply, WKNavigationDelegate, UIDocumentPickerDelegate {
    weak var web: WKWebView?
    var viva = false
    private var inicio = Date(), refez = false
    private var motor: Motor { .shared }
    private var pastaFim: ((Any?, String?) -> Void)?

    func recado(_ json: String) { DispatchQueue.main.async { self.web?.evaluateJavaScript("window.gdmNative&&gdmNative(\(json))", completionHandler: nil) } }

    func carrega() {
        guard let u = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web") else { return }
        inicio = Date(); web?.loadFileURL(u, allowingReadAccessTo: u.deletingLastPathComponent())
        // Se a página não responder, tenta mais uma vez em vez de deixar a tela em branco.
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) { [weak self] in
            guard let self, !self.viva, !self.refez, UIApplication.shared.applicationState == .active else { return }
            self.refez = true; NSLog("GDM tela sem resposta, abrindo de novo"); self.carrega()
        }
    }

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { NSLog("GDM tela derrubada pelo iPhone, abrindo de novo"); viva = false; carrega() }
    func webView(_ w: WKWebView, didFail n: WKNavigation!, withError e: Error) { NSLog("GDM tela falhou: %@", e.localizedDescription) }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { NSLog("GDM tela não abriu: %@", e.localizedDescription) }

    func userContentController(_ c: WKUserContentController, didReceive msg: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        let fim: (Any?, String?) -> Void = { r, e in DispatchQueue.main.async { e == nil ? replyHandler(r ?? NSNull(), nil) : replyHandler(nil, e) } }
        guard let t = msg.body as? String, let a = (try? JSONSerialization.jsonObject(with: Data(t.utf8))) as? [Any], let op = a.first as? String else { fim(nil, "pedido inválido"); return }
        func s(_ i: Int) -> String { i < a.count ? (a[i] as? String ?? "") : "" }
        switch op {
        case "cmd":
            motor.pede(s(1), Motor.json(Array(a.dropFirst(2)))) { r, e in fim(r, e) }
        case "share":
            partilha(s(1), s(2)); fim(nil, nil)
        case "pasta":
            DispatchQueue.main.async { self.pedePasta(fim) }
        case "awake":
            UIApplication.shared.isIdleTimerDisabled = (a.count > 1 ? a[1] as? Bool : nil) ?? false; fim(nil, nil)
        case "certo":
            DispatchQueue.main.async { UINotificationFeedbackGenerator().notificationOccurred(.success) }; fim(nil, nil)
        case "toque":
            DispatchQueue.main.async { UIImpactFeedbackGenerator(style: .light).impactOccurred() }; fim(nil, nil)
        case "fundo":
            let k = UserDefaults.standard; k.set([s(1), s(2), s(3)], forKey: "tema"); DispatchQueue.main.async { self.pinta() }; fim(nil, nil)
        case "desenhou":
            NSLog("GDM tela desenhada: %@, %d ms", s(1), Int(Date().timeIntervalSince(inicio) * 1000)); fim(nil, nil)
        case "erro":
            NSLog("GDM tela erro: %@", s(1)); fim(nil, nil)
        case "pronta":
            motor.visivel(UIApplication.shared.applicationState == .active); viva = true
            let v = motor.aAbrir; motor.aAbrir = nil; fim(v.map { "\"\($0)\"" }, nil)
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

    /// O fundo atrás da página, o teclado e a barra de status seguem o tema escolhido.
    func pinta() {
        let g = UserDefaults.standard.stringArray(forKey: "tema") ?? []
        let claro = Self.cor(g.first) ?? UIColor(red: 0.965, green: 0.945, blue: 0.969, alpha: 1), escuro = Self.cor(g.count > 1 ? g[1] : nil) ?? UIColor(red: 0.078, green: 0.024, blue: 0.082, alpha: 1)
        web?.backgroundColor = UIColor { $0.userInterfaceStyle == .dark ? escuro : claro }
        let m = g.count > 2 ? g[2] : "auto", e: UIUserInterfaceStyle = m == "claro" ? .light : m == "escuro" ? .dark : .unspecified
        web?.overrideUserInterfaceStyle = e
        for c in UIApplication.shared.connectedScenes { (c as? UIWindowScene)?.windows.forEach { $0.overrideUserInterfaceStyle = e } }
    }

    private static func cor(_ h: String?) -> UIColor? {
        guard let h, h.count == 7, h.first == "#", let v = UInt32(h.dropFirst(), radix: 16) else { return nil }
        return UIColor(red: CGFloat(v >> 16 & 255) / 255, green: CGFloat(v >> 8 & 255) / 255, blue: CGFloat(v & 255) / 255, alpha: 1)
    }

    /// Abre o seletor do iPhone para a pessoa escolher onde guardar a cópia, por exemplo no iCloud Drive.
    private func pedePasta(_ fim: @escaping (Any?, String?) -> Void) {
        guard let w = web, var topo = w.window?.rootViewController else { fim(nil, "a tela não está aberta"); return }
        while let x = topo.presentedViewController { topo = x }
        pastaFim?(nil, nil); pastaFim = fim
        let v = UIDocumentPickerViewController(forOpeningContentTypes: [.folder])
        v.delegate = self
        topo.present(v, animated: true)
    }

    func documentPicker(_ c: UIDocumentPickerViewController, didPickDocumentsAt l: [URL]) {
        let f = pastaFim; pastaFim = nil
        guard let u = l.first else { f?(nil, nil); return }
        do { try Copia.escolhe(u); f?("true", nil) } catch { f?(nil, error.localizedDescription) }
    }

    func documentPickerWasCancelled(_ c: UIDocumentPickerViewController) { let f = pastaFim; pastaFim = nil; f?(nil, nil) }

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
        w.navigationDelegate = context.coordinator
        if #available(iOS 16.4, *) { w.isInspectable = true }
        context.coordinator.web = w
        context.coordinator.pinta()
        Motor.shared.tela = context.coordinator
        context.coordinator.carrega()
        return w
    }

    func updateUIView(_ w: WKWebView, context: Context) {}
}
