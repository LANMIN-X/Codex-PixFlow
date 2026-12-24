// Run from native/. The signing key must never be included in a build or repository.
import Foundation
import CryptoKit

typealias SigningKey = Curve25519.Signing.PrivateKey
let directory = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support/Codex PixFlow Signing")
let secret = directory.appendingPathComponent("ed25519.key")
let publicKeyFile = URL(fileURLWithPath: "update.pub")
let repo = "https://github.com/LANMIN-X/Codex-PixFlow/releases/download"

func run() throws {
    if CommandLine.arguments.dropFirst().first == "init" {
        let key = SigningKey()
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true, attributes: [.posixPermissions: 0o700])
        try key.rawRepresentation.write(to: secret, options: .withoutOverwriting)
        try (key.publicKey.rawRepresentation.base64EncodedString() + "\n").data(using: .utf8)!.write(to: publicKeyFile, options: .withoutOverwriting)
        return
    }
    let key = try SigningKey(rawRepresentation: Data(contentsOf: secret))
    let expected = try String(contentsOf: publicKeyFile, encoding: .utf8).trimmingCharacters(in: .whitespacesAndNewlines)
    guard key.publicKey.rawRepresentation.base64EncodedString() == expected else { throw ReleaseError.wrongKey }
    if CommandLine.arguments.dropFirst().first == "nodes" {
        let payload = FileHandle.standardInput.readDataToEndOfFile()
        guard payload.starts(with: Data("Codex PixFlow nodes\n".utf8)) else { throw ReleaseError.wrongBuild }
        print(try key.signature(for: payload).base64EncodedString())
        return
    }
    let output = URL(fileURLWithPath: "../dist", isDirectory: true)
    let app = output.appendingPathComponent("Codex PixFlow.app")
    guard let info = Bundle(url: app), let id = info.bundleIdentifier,
          let version = info.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String,
          version == (try String(contentsOfFile: "../VERSION", encoding: .utf8)).trimmingCharacters(in: .whitespacesAndNewlines)
    else { throw ReleaseError.wrongBuild }
    let target = "darwin-arm64"
    let name = "Codex-PixFlow-\(version)-\(target).tar.gz"
    let file = output.appendingPathComponent(name)
    let tar = Process()
    tar.executableURL = URL(fileURLWithPath: "/usr/bin/tar")
    tar.arguments = ["--no-mac-metadata", "-czf", file.path, "-C", output.path, app.lastPathComponent]
    tar.environment = ["COPYFILE_DISABLE": "1"]
    try tar.run()
    tar.waitUntilExit()
    guard tar.terminationStatus == 0 else { throw ReleaseError.archiveFailed }
    let data = try Data(contentsOf: file, options: .mappedIfSafe)
    let digest = Data(SHA256.hash(data: data))
    let hex = digest.map { String(format: "%02x", $0) }.joined()
    // MyGo's v2 signature binds the archive to the app, platform and target version.
    let statement = "mygo-update-file-2\napp \(id)\nkind archive\ntarget \(target)\nversion \(version)\nfrom \nsha256 \(hex)\n"
    let manifest: [String: Any] = [
        "version": version, "url": "\(repo)/v\(version)/\(name)", "size": data.count,
        "date": ISO8601DateFormatter().string(from: Date()),
        "signature": try key.signature(for: digest).base64EncodedString(),
        "signature2": try key.signature(for: Data(statement.utf8)).base64EncodedString()
    ]
    guard let legacy = manifest["signature"] as? String, let v2 = manifest["signature2"] as? String,
          let legacyBytes = Data(base64Encoded: legacy), let v2Bytes = Data(base64Encoded: v2),
          key.publicKey.isValidSignature(legacyBytes, for: digest),
          key.publicKey.isValidSignature(v2Bytes, for: Data(statement.utf8))
    else { throw ReleaseError.wrongKey }
    try JSONSerialization.data(withJSONObject: manifest, options: [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes])
        .write(to: output.appendingPathComponent("update-\(target).json"), options: .atomic)
    print("\(name) SHA-256 \(hex)")
}

enum ReleaseError: Error { case wrongKey, wrongBuild, archiveFailed }
do { try run() } catch { print("Release failed: \(error)"); exit(1) }
