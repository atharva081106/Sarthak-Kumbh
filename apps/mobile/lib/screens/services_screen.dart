import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../services/api_client.dart';

class ServicesScreen extends StatefulWidget {
  const ServicesScreen({super.key, required this.api, required this.locale});

  final ApiClient api;
  final String locale;

  @override
  State<ServicesScreen> createState() => _ServicesScreenState();
}

class _ServicesScreenState extends State<ServicesScreen> {
  List<dynamic> _emergency = [];
  List<dynamic> _parking = [];
  List<dynamic> _stays = [];
  final _descCtrl = TextEditingController();
  final _locCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  String? _lfResult;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final e = await widget.api.getWithCache('/emergency', 'emergency');
    final p = await widget.api.getWithCache('/parking', 'parking');
    final a = await widget.api.getWithCache('/accommodations', 'accommodations');
    if (!mounted) return;
    setState(() {
      _emergency = ((e['data'] as Map)['items'] as List?) ?? [];
      _parking = ((p['data'] as Map)['items'] as List?) ?? [];
      _stays = ((a['data'] as Map)['items'] as List?) ?? [];
    });
  }

  Future<void> _submitLostFound() async {
    if (_descCtrl.text.trim().length < 5 || _phoneCtrl.text.trim().length < 7) {
      setState(() => _lfResult = 'Enter description and valid phone number.');
      return;
    }
    try {
      final ok = await widget.api.submitLostFound(
        reportKind: 'missing_person',
        isMinor: false,
        description: _descCtrl.text.trim(),
        location: _locCtrl.text.trim(),
        phone: _phoneCtrl.text.trim(),
      );
      setState(() {
        _lfResult = ok
            ? 'Confidentially routed to Nashik Police Helpdesk.'
            : 'Submission failed. Call 112 directly.';
      });
      if (ok) {
        _descCtrl.clear();
        _locCtrl.clear();
        _phoneCtrl.clear();
      }
    } catch (_) {
      setState(() => _lfResult = 'Offline. Please call 112 or visit nearest Helpdesk.');
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('Emergency Directory', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 17)),
        const SizedBox(height: 8),
        ..._emergency.map((raw) {
          final item = raw as Map<String, dynamic>;
          return Card(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
              side: const BorderSide(color: Color(0xFFE3DACB)),
            ),
            child: ListTile(
              leading: const Icon(Icons.phone_in_talk, color: Color(0xFFD94F21)),
              title: Text(item['name_en'] as String? ?? ''),
              subtitle: Text('${item['phone_number']} · ${item['address']}'),
              onTap: () => launchUrl(Uri(scheme: 'tel', path: item['phone_number'] as String)),
            ),
          );
        }),
        const SizedBox(height: 16),
        const Text('Parking Zones', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 17)),
        const SizedBox(height: 8),
        ..._parking.map((raw) {
          final p = raw as Map<String, dynamic>;
          return Card(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
              side: const BorderSide(color: Color(0xFFE3DACB)),
            ),
            child: ListTile(
              title: Text(p['name_en'] as String? ?? ''),
              subtitle: Text('${p['zone']} · Status: ${p['status']}'),
            ),
          );
        }),
        const SizedBox(height: 16),
        const Text('Verified Accommodations', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 17)),
        const SizedBox(height: 8),
        ..._stays.map((raw) {
          final s = raw as Map<String, dynamic>;
          return Card(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
              side: const BorderSide(color: Color(0xFFE3DACB)),
            ),
            child: ListTile(
              title: Text(s['name_en'] as String? ?? ''),
              subtitle: Text('${s['address']} · ${s['availability_source']}'),
            ),
          );
        }),
        const SizedBox(height: 20),
        const Text('Confidential Lost & Found Helpdesk', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
        const SizedBox(height: 8),
        TextField(
          controller: _phoneCtrl,
          decoration: const InputDecoration(labelText: 'Contact Phone', border: OutlineInputBorder()),
        ),
        const SizedBox(height: 8),
        TextField(
          controller: _locCtrl,
          decoration: const InputDecoration(labelText: 'Last Seen Location', border: OutlineInputBorder()),
        ),
        const SizedBox(height: 8),
        TextField(
          controller: _descCtrl,
          decoration: const InputDecoration(labelText: 'Description', border: OutlineInputBorder()),
        ),
        const SizedBox(height: 10),
        ElevatedButton(
          onPressed: _submitLostFound,
          style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF141210), foregroundColor: Colors.white),
          child: const Text('Send to Police Helpdesk'),
        ),
        if (_lfResult != null) ...[
          const SizedBox(height: 8),
          Text(_lfResult!, style: const TextStyle(fontSize: 12, color: Color(0xFFD94F21))),
        ],
      ],
    );
  }
}
