import BackgroundTasks
import SwiftUI
import UserNotifications

final class Delegado: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        let c = UNUserNotificationCenter.current()
        c.delegate = self
        c.setNotificationCategories([UNNotificationCategory(identifier: "pergunta", actions: [
            UNNotificationAction(identifier: "limpo", title: "Não bebi, dia normal", options: []),
            UNNotificationAction(identifier: "responder", title: "Responder", options: [.foreground]),
        ], intentIdentifiers: [], options: [])])
        Motor.shared.liga() // precisa ser já na abertura: é assim que o iOS devolve a conexão em segundo plano
        return true
    }

    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification, withCompletionHandler f: @escaping (UNNotificationPresentationOptions) -> Void) { f([.banner, .sound]) }

    /// Tocar no aviso abre a tela certa. "Não bebi, dia normal" arquiva o dia sem abrir o app.
    func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse, withCompletionHandler f: @escaping () -> Void) {
        let id = r.notification.request.identifier
        if r.actionIdentifier == "limpo" {
            Motor.shared.pede("checkNada", "[]") { _, _ in DispatchQueue.main.async(execute: f) }
            return
        }
        if r.actionIdentifier != UNNotificationDismissActionIdentifier {
            let v = id.hasPrefix("check") ? "check" : id.hasPrefix("deitar") || id.hasPrefix("acordar") ? "agenda" : id == "bateria" || id == "carregador" || id == "longe" ? "puls" : id == "copia" ? "copia" : id.hasPrefix("corrida") ? "corrida" : id.hasPrefix("ativ") ? "ativ" : id.hasPrefix("cochilo") ? "cochilo" : id == "semana" ? "semana" : id == "parado" ? "parado" : "hoje"
            DispatchQueue.main.async { Motor.shared.abre(v) }
        }
        f()
    }
}

@main
struct GDMPulse: App {
    @UIApplicationDelegateAdaptor(Delegado.self) private var delegado
    @Environment(\.scenePhase) private var fase

    var body: some Scene {
        WindowGroup { TelaCheia() }
            .onChange(of: fase) { _, nova in
                if nova == .active { Motor.shared.visivel(true) }
                if nova == .background { Motor.shared.visivel(false); Motor.agenda() }
            }
            .backgroundTask(.appRefresh(Motor.tarefa)) { Motor.agenda(); await Motor.shared.acorda() }
    }
}
