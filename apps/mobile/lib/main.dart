import 'package:flutter/material.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;

void main() => runApp(const DualVisionMobileApp());

class DualVisionMobileApp extends StatelessWidget {
  const DualVisionMobileApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'DualVision Mobile',
      theme: ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xff176b87)), useMaterial3: true),
      home: const PairingScreen(),
    );
  }
}

class PairingScreen extends StatefulWidget {
  const PairingScreen({super.key});

  @override
  State<PairingScreen> createState() => _PairingScreenState();
}

class _PairingScreenState extends State<PairingScreen> {
  bool paired = false;
  String sessionId = '';
  final RTCVideoRenderer renderer = RTCVideoRenderer();
  io.Socket? socket;

  @override
  void initState() {
    super.initState();
    renderer.initialize();
  }

  Future<void> join(String raw) async {
    final uri = Uri.parse(raw);
    sessionId = uri.queryParameters['sessionId'] ?? '';
    await [Permission.camera, Permission.microphone].request();
    final stream = await navigator.mediaDevices.getUserMedia({'video': {'facingMode': 'environment'}, 'audio': true});
    renderer.srcObject = stream;
    socket = io.io('http://localhost:8080', io.OptionBuilder().setTransports(['websocket']).setAuth({'token': 'mobile-pairing-token'}).build());
    socket!.emit('session:join', {'sessionId': sessionId, 'device': 'mobile'});
    setState(() => paired = true);
  }

  @override
  void dispose() {
    renderer.dispose();
    socket?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (paired) {
      return Scaffold(
        appBar: AppBar(title: const Text('DualVision Mobile Camera')),
        body: Column(children: [
          Expanded(child: RTCVideoView(renderer, objectFit: RTCVideoViewObjectFit.RTCVideoViewObjectFitCover)),
          Padding(
            padding: const EdgeInsets.all(16),
            child: FilledButton.icon(onPressed: () {}, icon: const Icon(Icons.videocam), label: Text('Streaming session $sessionId')),
          )
        ]),
      );
    }
    return Scaffold(
      appBar: AppBar(title: const Text('Scan Pairing QR')),
      body: MobileScanner(
        onDetect: (capture) {
          final value = capture.barcodes.firstOrNull?.rawValue;
          if (value != null) join(value);
        },
      ),
    );
  }
}
