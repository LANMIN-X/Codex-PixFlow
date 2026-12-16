import CoreML
import Foundation

// Compile at build time so generation never writes inside the signed bundle.
func run() throws {
    let args = CommandLine.arguments
    guard args.count == (args.count > 1 && args[1] == "--compile" ? 4 : 3) else { throw NSError(domain: "Depth", code: 4) }
    let modelURL = URL(fileURLWithPath: args[2])
    if args[1] == "--compile" {
        let compiled = try MLModel.compileModel(at: modelURL)
        try FileManager.default.moveItem(at: compiled, to: URL(fileURLWithPath: args[3]))
        return
    }
    let model = try MLModel(contentsOf: modelURL)
    let input = try MLFeatureValue(imageAt: URL(fileURLWithPath: args[1]),
                                   pixelsWide: 518, pixelsHigh: 392,
                                   pixelFormatType: kCVPixelFormatType_32BGRA,
                                   options: [.cropAndScale: 1])
    let result = try model.prediction(from: MLDictionaryFeatureProvider(dictionary: ["image": input]))
    guard let depth = result.featureValue(for: "depth")?.imageBufferValue,
          CVPixelBufferGetPixelFormatType(depth) == kCVPixelFormatType_OneComponent16Half,
          CVPixelBufferLockBaseAddress(depth, .readOnly) == kCVReturnSuccess else {
        throw NSError(domain: "Depth", code: 1)
    }
    defer { CVPixelBufferUnlockBaseAddress(depth, .readOnly) }
    guard let base = CVPixelBufferGetBaseAddress(depth) else { throw NSError(domain: "Depth", code: 2) }
    var values = [Float]()
    for y in 0..<CVPixelBufferGetHeight(depth) {
        let row = base.advanced(by: y * CVPixelBufferGetBytesPerRow(depth)).assumingMemoryBound(to: Float16.self)
        for x in 0..<CVPixelBufferGetWidth(depth) { values.append(Float(row[x])) }
    }
    guard let low = values.min(), let high = values.max(), high > low, values.allSatisfy({ $0.isFinite }) else {
        throw NSError(domain: "Depth", code: 3)
    }
    FileHandle.standardOutput.write(Data(values.map { UInt8(clamping: Int((($0-low)/(high-low)*255).rounded())) }))
}

do { try run() } catch {
    FileHandle.standardError.write(Data("\(error)\n".utf8))
    exit(1)
}
