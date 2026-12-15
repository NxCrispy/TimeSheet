import AuthenticationServices
import Security
import CryptoKit
import Foundation
import UIKit
import WebKit

// MARK: - AuthBridge

/// Shows Apple's or Google's own sign-in and hands the result to the page:
///   page → app:  auth {provider: "apple" | "google", nonce}
///   app → page:  window.__authResult({idToken, accessToken?, name?} | {error})
/// The page then signs in to Firebase with that token.
@MainActor
final class AuthBridge: NSObject, WKScriptMessageHandler {
    weak var webView: WKWebView?

    // From GoogleService-Info.plist
    private let googleClientID = "949110377502-n9j8f7pg81gup7uvkc4d79t8ns1fjnd5.apps.googleusercontent.com"
    private let googleScheme = "com.googleusercontent.apps.949110377502-n9j8f7pg81gup7uvkc4d79t8ns1fjnd5"

    private var appleDelegate: AppleDelegate?
    private var webSession: ASWebAuthenticationSession?

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let d = message.body as? [String: Any], let provider = d["provider"] as? String else { return }
        let nonce = d["nonce"] as? String ?? ""
        if provider == "apple" { signInWithApple(nonce: nonce) } else { signInWithGoogle() }
    }

    private func reply(_ result: [String: Any]) {
        guard let data = try? JSONSerialization.data(withJSONObject: result),
              let json = String(data: data, encoding: .utf8) else { return }
        webView?.evaluateJavaScript("window.__authResult && window.__authResult(\(json))")
    }

    // MARK: Apple

    private func signInWithApple(nonce: String) {
        let request = ASAuthorizationAppleIDProvider().createRequest()
        request.requestedScopes = [.fullName, .email]
        request.nonce = SHA256.hash(data: Data(nonce.utf8)).map { String(format: "%02x", $0) }.joined()
        let delegate = AppleDelegate { [weak self] result in
            self?.reply(result)
            self?.appleDelegate = nil
        }
        appleDelegate = delegate
        let controller = ASAuthorizationController(authorizationRequests: [request])
        controller.delegate = delegate
        controller.presentationContextProvider = delegate
        controller.performRequests()
    }

    // MARK: Google (OAuth with PKCE, no extra SDK)

    private func signInWithGoogle() {
        let verifier = Self.randomURLSafe(48)
        let challenge = Data(SHA256.hash(data: Data(verifier.utf8))).base64URL
        let redirect = "\(googleScheme):/oauth2redirect"
        var c = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        c.queryItems = [
            .init(name: "client_id", value: googleClientID),
            .init(name: "redirect_uri", value: redirect),
            .init(name: "response_type", value: "code"),
            .init(name: "scope", value: "openid email profile"),
            .init(name: "code_challenge", value: challenge),
            .init(name: "code_challenge_method", value: "S256"),
            .init(name: "prompt", value: "select_account"),
        ]
        let session = ASWebAuthenticationSession(url: c.url!, callbackURLScheme: googleScheme) { [weak self] url, error in
            Task { @MainActor in
                guard let self else { return }
                self.webSession = nil
                guard error == nil, let url,
                      let code = URLComponents(url: url, resolvingAgainstBaseURL: false)?
                        .queryItems?.first(where: { $0.name == "code" })?.value else {
                    self.reply(["error": "cancelled"]); return
                }
                self.reply(await self.exchange(code: code, verifier: verifier, redirect: redirect))
            }
        }
        session.presentationContextProvider = AnchorProvider.shared
        session.prefersEphemeralWebBrowserSession = false
        webSession = session
        if !session.start() { reply(["error": "unavailable"]) }
    }

    private func exchange(code: String, verifier: String, redirect: String) async -> [String: Any] {
        var req = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
        req.httpMethod = "POST"
        req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        let form = ["code": code, "client_id": googleClientID, "redirect_uri": redirect,
                    "grant_type": "authorization_code", "code_verifier": verifier]
        req.httpBody = form.map { "\($0.key)=\($0.value.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "")" }
            .joined(separator: "&").data(using: .utf8)
        guard let (data, _) = try? await URLSession.shared.data(for: req),
              let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let idToken = obj["id_token"] as? String else { return ["error": "failed"] }
        return ["idToken": idToken, "accessToken": obj["access_token"] as? String ?? ""]
    }

    private static func randomURLSafe(_ n: Int) -> String {
        var bytes = [UInt8](repeating: 0, count: n)
        _ = SecRandomCopyBytes(kSecRandomDefault, n, &bytes)
        return Data(bytes).base64URL
    }
}

private extension Data {
    var base64URL: String {
        base64EncodedString().replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }
}

/// The window that sign-in sheets are shown over.
final class AnchorProvider: NSObject, ASWebAuthenticationPresentationContextProviding {
    static let shared = AnchorProvider()
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.first ?? ASPresentationAnchor()
    }
}

final class AppleDelegate: NSObject, ASAuthorizationControllerDelegate, ASAuthorizationControllerPresentationContextProviding {
    private let done: ([String: Any]) -> Void
    init(done: @escaping ([String: Any]) -> Void) { self.done = done }

    func presentationAnchor(for controller: ASAuthorizationController) -> ASPresentationAnchor {
        UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.first ?? ASPresentationAnchor()
    }
    func authorizationController(controller: ASAuthorizationController, didCompleteWithAuthorization authorization: ASAuthorization) {
        guard let cred = authorization.credential as? ASAuthorizationAppleIDCredential,
              let tokenData = cred.identityToken, let token = String(data: tokenData, encoding: .utf8) else {
            done(["error": "failed"]); return
        }
        let name = [cred.fullName?.givenName, cred.fullName?.familyName].compactMap { $0 }.joined(separator: " ")
        done(["idToken": token, "name": name])
    }
    func authorizationController(controller: ASAuthorizationController, didCompleteWithError error: Error) {
        let cancelled = (error as? ASAuthorizationError)?.code == .canceled
        done(["error": cancelled ? "cancelled" : "failed"])
    }
}
