import Foundation
import SwiftUI
import UIKit
import MessageUI
import UserNotifications
import WebKit

// MARK: - HeuresApp

@main
struct HeuresApp: App {
    var body: some Scene {
        WindowGroup {
            TimesheetView()
                .ignoresSafeArea()          // the page pads itself around the notch and home bar
                .background(Color("LaunchBackground"))
        }
    }
}

// MARK: - TimesheetView

/// Shows the timesheet page bundled in the app (Web/index.html) and connects it to the phone:
///   store    – the page sends its data to be saved on the phone
///   copy     – copy text to the clipboard (weekly summary, km log)
///   share    – share a file (backup) with the iPhone share sheet
///   reminder – weekly "copy your summary" notification (ReminderNotifications.swift)
struct TimesheetView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: "app")

        // Hand the saved data to the page before its scripts run.
        let saved = Storage.loadForPage()
        let boot = WKUserScript(source: "window.__nativeState = \(saved);",
                                injectionTime: .atDocumentStart, forMainFrameOnly: true)
        let ucc = config.userContentController
        ucc.addUserScript(boot)
        context.coordinator.ucc = ucc
        // No pinch or double-tap zoom: it should feel like an app, not a web page.
        let noZoom = WKUserScript(source: """
            var m = document.querySelector('meta[name=viewport]') || document.head.appendChild(document.createElement('meta'));
            m.name = 'viewport';
            m.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';
            var s = document.createElement('style'); s.textContent = 'html{touch-action:manipulation;-webkit-text-size-adjust:100%}';
            document.head.appendChild(s);
            """, injectionTime: .atDocumentEnd, forMainFrameOnly: true)
        ucc.addUserScript(noZoom)
        context.coordinator.noZoom = noZoom
        ucc.add(context.coordinator, name: "store")
        ucc.add(context.coordinator, name: "copy")
        ucc.add(context.coordinator, name: "share")
        ucc.add(context.coordinator, name: "photo")
        ucc.add(context.coordinator, name: "photoDelete")
        ucc.add(context.coordinator, name: "shareExtras")
        ucc.add(context.coordinator, name: "shareFile")
        ucc.add(context.coordinator, name: "mail")
        ucc.add(ReminderNotifications(), name: "reminder")
        ucc.add(context.coordinator.auth, name: "auth")

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.isOpaque = false
        webView.backgroundColor = UIColor(named: "LaunchBackground")
        webView.scrollView.backgroundColor = UIColor(named: "LaunchBackground")
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = false
        webView.scrollView.minimumZoomScale = 1
        webView.scrollView.maximumZoomScale = 1
        webView.scrollView.bouncesZoom = false
        webView.scrollView.pinchGestureRecognizer?.isEnabled = false
        context.coordinator.auth.webView = webView
        webView.load(URLRequest(url: URL(string: "app://local/index.html")!))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

    @MainActor
    final class Coordinator: NSObject, WKScriptMessageHandler, MFMailComposeViewControllerDelegate {
        let auth = AuthBridge()
        weak var ucc: WKUserContentController?
        var noZoom: WKUserScript?
        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            switch message.name {
            case "store":
                if let json = message.body as? String {
                    Storage.save(json)
                    // Keep the start-up data current, so a reload (e.g. after changing the language) gets the latest save.
                    if let ucc, let noZoom {
                        ucc.removeAllUserScripts()
                        ucc.addUserScript(WKUserScript(source: "window.__nativeState = \(Storage.loadForPage());",
                                                       injectionTime: .atDocumentStart, forMainFrameOnly: true))
                        ucc.addUserScript(noZoom)
                    }
                }
            case "copy":
                if let text = message.body as? String { UIPasteboard.general.string = text }
            case "share":
                guard let d = message.body as? [String: Any], let text = d["text"] as? String else { return }
                let name = (d["filename"] as? String) ?? "heures-backup.json"
                share(text: text, filename: name)
            case "photo":
                guard let d = message.body as? [String: Any], let id = d["id"] as? String,
                      let b64 = d["data"] as? String, let data = Data(base64Encoded: b64) else { return }
                Photos.save(id: id, data: data)
            case "photoDelete":
                if let id = message.body as? String { Photos.delete(id: id) }
            case "shareExtras":
                guard let d = message.body as? [String: Any], let text = d["text"] as? String else { return }
                let urls = ((d["photos"] as? [String]) ?? []).compactMap { Photos.url(id: $0) }
                present(items: [text as Any] + urls.map { $0 as Any })
            case "shareFile":
                guard let d = message.body as? [String: Any], let b64 = d["base64"] as? String,
                      let data = Data(base64Encoded: b64) else { return }
                let name = ((d["filename"] as? String) ?? "heures.xlsx").replacingOccurrences(of: "/", with: "-")
                let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
                do { try data.write(to: url, options: .atomic) } catch { return }
                present(items: [url])
            case "mail":
                // The weekly email to the accountant: open Mail with everything filled in.
                guard let d = message.body as? [String: Any] else { return }
                let to = (d["to"] as? String) ?? "", subject = (d["subject"] as? String) ?? "", body = (d["body"] as? String) ?? ""
                if MFMailComposeViewController.canSendMail() {
                    let m = MFMailComposeViewController()
                    m.mailComposeDelegate = self
                    if !to.isEmpty { m.setToRecipients([to]) }
                    m.setSubject(subject)
                    m.setMessageBody(body, isHTML: false)
                    topController()?.present(m, animated: true)
                } else {
                    var c = URLComponents()
                    c.scheme = "mailto"; c.path = to
                    c.queryItems = [URLQueryItem(name: "subject", value: subject), URLQueryItem(name: "body", value: body)]
                    if let url = c.url { UIApplication.shared.open(url) }
                }
            default:
                break
            }
        }

        nonisolated func mailComposeController(_ controller: MFMailComposeViewController, didFinishWith result: MFMailComposeResult, error: Error?) {
            Task { @MainActor in controller.dismiss(animated: true) }
        }

        private func topController() -> UIViewController? {
            guard let root = UIApplication.shared.connectedScenes
                .compactMap({ ($0 as? UIWindowScene)?.keyWindow }).first?.rootViewController else { return nil }
            var top = root
            while let presented = top.presentedViewController { top = presented }
            return top
        }

        private func share(text: String, filename: String) {
            let url = FileManager.default.temporaryDirectory.appendingPathComponent(filename)
            do { try text.write(to: url, atomically: true, encoding: .utf8) } catch { return }
            present(items: [url])
        }

        private func present(items: [Any]) {
            guard let root = UIApplication.shared.connectedScenes
                .compactMap({ ($0 as? UIWindowScene)?.keyWindow }).first?.rootViewController else { return }
            var top = root
            while let presented = top.presentedViewController { top = presented }
            let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = top.view
            top.present(sheet, animated: true)
        }
    }
}

/// Serves the files in the app's Web folder at app://local/…
@MainActor
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    private let types = ["html": "text/html", "js": "text/javascript", "css": "text/css",
                         "json": "application/json", "png": "image/png", "svg": "image/svg+xml"]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url,
              let base = Bundle.main.resourceURL?.appendingPathComponent("Web", isDirectory: true) else {
            task.didFailWithError(URLError(.badURL)); return
        }
        let path = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        if path.hasPrefix("photos/") {
            let id = String(path.dropFirst("photos/".count)).replacingOccurrences(of: ".jpg", with: "")
            guard let file = Photos.url(id: id), let data = try? Data(contentsOf: file) else {
                task.didFailWithError(URLError(.fileDoesNotExist)); return
            }
            let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                           headerFields: ["Content-Type": "image/jpeg", "Content-Length": "\(data.count)"])!
            task.didReceive(response); task.didReceive(data); task.didFinish()
            return
        }
        let file = base.appendingPathComponent(path).standardizedFileURL
        guard file.path.hasPrefix(base.standardizedFileURL.path), let data = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist)); return
        }
        let mime = types[file.pathExtension.lowercased()] ?? "application/octet-stream"
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                       headerFields: ["Content-Type": "\(mime); charset=utf-8",
                                                      "Content-Length": "\(data.count)"])!
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

// MARK: - Photos of extras

/// Photos of extras, saved as JPEGs in Application Support/photos (included in iPhone/iCloud backups).
enum Photos {
    private static var folder: URL {
        let f = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("photos", isDirectory: true)
        try? FileManager.default.createDirectory(at: f, withIntermediateDirectories: true)
        return f
    }
    private static func safe(_ id: String) -> Bool {
        !id.isEmpty && id.count <= 40 && id.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber) }
    }
    static func save(id: String, data: Data) {
        guard safe(id) else { return }
        try? data.write(to: folder.appendingPathComponent("\(id).jpg"), options: .atomic)
    }
    static func delete(id: String) {
        guard safe(id) else { return }
        try? FileManager.default.removeItem(at: folder.appendingPathComponent("\(id).jpg"))
    }
    static func url(id: String) -> URL? {
        guard safe(id) else { return nil }
        let u = folder.appendingPathComponent("\(id).jpg")
        return FileManager.default.fileExists(atPath: u.path) ? u : nil
    }
}

// MARK: - Storage

/// Saves the timesheet as one JSON file in the app's Application Support folder
/// (included in iPhone/iCloud backups). The previous save is kept as timesheet.prev.json.
enum Storage {
    private static var folder: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    }
    private static var file: URL { folder.appendingPathComponent("timesheet.json") }
    private static var previous: URL { folder.appendingPathComponent("timesheet.prev.json") }

    /// The saved data as a JavaScript value for the page, or `null` when there is nothing (valid) saved.
    /// A file that can't be read is set aside, never overwritten, so nothing is lost.
    static func loadForPage() -> String {
        for url in [file, previous] {
            guard let data = try? Data(contentsOf: url) else { continue }
            if (try? JSONSerialization.jsonObject(with: data)) != nil,
               let text = String(data: data, encoding: .utf8) {
                return text
                    .replacingOccurrences(of: "\u{2028}", with: "\\u2028")
                    .replacingOccurrences(of: "\u{2029}", with: "\\u2029")
            }
            let stamp = Int(Date().timeIntervalSince1970)
            try? FileManager.default.moveItem(at: url, to: folder.appendingPathComponent("timesheet-unreadable-\(stamp).json"))
        }
        return "null"
    }

    static func save(_ json: String) {
        guard let data = json.data(using: .utf8),
              (try? JSONSerialization.jsonObject(with: data)) != nil else { return }
        let fm = FileManager.default
        try? fm.createDirectory(at: folder, withIntermediateDirectories: true)
        if fm.fileExists(atPath: file.path) {
            try? fm.removeItem(at: previous)
            try? fm.copyItem(at: file, to: previous)
        }
        try? data.write(to: file, options: .atomic)
    }
}

// MARK: - ReminderNotifications

/// Weekly "copy your summary" notification. The page sends its reminder setting on launch and whenever it changes:
///   {on, weekday, hour, minute, title, body}   weekday: 1 = Sunday … 7 = Saturday, Toronto time.
@MainActor
final class ReminderNotifications: NSObject, WKScriptMessageHandler {
    nonisolated static let requestID = "weekly-summary-reminder"

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let d = message.body as? [String: Any] else { return }
        let center = UNUserNotificationCenter.current()
        center.removePendingNotificationRequests(withIdentifiers: [Self.requestID])

        guard (d["on"] as? Bool) == true,
              let weekday = d["weekday"] as? Int,
              let hour = d["hour"] as? Int,
              let minute = d["minute"] as? Int else { return }
        let title = d["title"] as? String ?? "Timesheet"
        let body = d["body"] as? String ?? "Time to copy this week’s summary."
        let id = Self.requestID

        center.requestAuthorization(options: [.alert, .sound]) { granted, _ in
            guard granted else { return }
            let content = UNMutableNotificationContent()
            content.title = title
            content.body = body
            content.sound = .default

            var when = DateComponents()
            when.calendar = Calendar(identifier: .gregorian)
            when.timeZone = TimeZone(identifier: "America/Toronto")
            when.weekday = weekday
            when.hour = hour
            when.minute = minute

            let trigger = UNCalendarNotificationTrigger(dateMatching: when, repeats: true)
            UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
        }
    }
}
