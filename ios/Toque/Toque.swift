import XCTest

/// O caminho dele no despertador, com o AlarmKit de verdade: ligar, permitir, testar o som, travar a tela, ver tocar e parar.
/// As fotos vão para /tmp/toque, que no simulador é a pasta do próprio computador.
final class Toque: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "br.gdm.pulse"), mola = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    func foto(_ n: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/toque/\(n).png")) }
    func diz(_ t: String) { NSLog("TOQUE %@", t) }
    func acha(_ a: XCUIApplication, _ t: String) -> XCUIElement { a.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", t)).firstMatch }
    func toca(_ e: XCUIElement, _ oque: String, _ s: Double = 60) { XCTAssert(e.waitForExistence(timeout: s), "não achei " + oque); e.tap() }

    override func setUp() { continueAfterFailure = false; try? FileManager.default.createDirectory(atPath: "/tmp/toque", withIntermediateDirectories: true) }

    func testDespertador() throws {
        app.launchArguments = ["-simular", "-aba", "despertador"]; app.launch()
        XCTAssert(app.webViews.firstMatch.waitForExistence(timeout: 300)); sleep(4); foto("1-abriu")
        toca(acha(app.webViews.firstMatch, "Tocar no iPhone"), "a chave", 120)
        let sim = mola.buttons.matching(NSPredicate(format: "label IN %@", ["Allow", "Permitir"])).firstMatch
        XCTAssert(sim.waitForExistence(timeout: 30), "o iPhone não perguntou"); foto("2-pedido"); sim.tap(); sleep(2); foto("3-ligado")
        // tela bloqueada, app aberto e tela de início: o som é do iPhone nos três; aqui se vê o que aparece
        for (i, onde) in ["bloqueado", "aberto", "inicio"].enumerated() {
            app.activate(); toca(app.webViews.buttons["Som"].firstMatch, "Testar, Som"); XCTAssert(acha(app, "Trave a tela").waitForExistence(timeout: 10))
            if onde == "bloqueado" { XCUIDevice.shared.perform(NSSelectorFromString("pressLockButton")) } else if onde == "inicio" { XCUIDevice.shared.press(.home) }
            let viu = acha(mola, "Teste do despertador").waitForExistence(timeout: 30); sleep(2); foto("\(4 + i)-\(onde)"); diz("\(onde): o iPhone mostrou \(viu ? "SIM" : "NAO")")
            try? mola.debugDescription.write(toFile: "/tmp/toque/\(onde).txt", atomically: true, encoding: .utf8)
            XCTAssert(viu, "não apareceu: " + onde)
            if onde == "bloqueado" { XCUIDevice.shared.press(.home); sleep(1) }
            app.activate(); let para = app.webViews.buttons["Parar"].firstMatch
            if para.waitForExistence(timeout: 10) { foto("\(4 + i)-\(onde)-app"); para.tap(); diz("\(onde): parou pelo app") } else { diz("\(onde): o app não mostrou Parar") ; XCTFail("sem Parar: " + onde) }
            sleep(2); XCTAssertFalse(acha(mola, "Teste do despertador").exists, "continua tocando: " + onde)
        }
        foto("7-fim")
    }
}
