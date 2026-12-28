import BackgroundTasks
import SwiftUI
import UserNotifications

final class Delegado: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        Motor.shared.liga() // precisa ser já na abertura: é assim que o iOS devolve a conexão em segundo plano
        return true
    }

    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification, withCompletionHandler f: @escaping (UNNotificationPresentationOptions) -> Void) { f([.banner, .sound]) }
}

@main
struct GDMPulse: App {
    @UIApplicationDelegateAdaptor(Delegado.self) private var delegado
    @Environment(\.scenePhase) private var fase

    var body: some Scene {
        WindowGroup { Tela().ignoresSafeArea() }
            .onChange(of: fase) { _, nova in
                if nova == .active { Motor.shared.visivel(true) }
                if nova == .background { Motor.shared.visivel(false); Motor.agenda() }
            }
            .backgroundTask(.appRefresh(Motor.tarefa)) { Motor.agenda(); await Motor.shared.acorda() }
    }
}
