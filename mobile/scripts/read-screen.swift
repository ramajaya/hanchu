// Prints the text in a screenshot: swift read-screen.swift screenshot.png
import AppKit
import Vision

let image = NSImage(contentsOfFile: CommandLine.arguments[1])!.cgImage(forProposedRect: nil, context: nil, hints: nil)!
let request = VNRecognizeTextRequest()
try VNImageRequestHandler(cgImage: image).perform([request])
for line in request.results ?? [] { print(line.topCandidates(1)[0].string) }
