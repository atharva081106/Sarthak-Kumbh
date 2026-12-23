import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../services/api_client.dart';

class AccountScreen extends StatefulWidget {
  const AccountScreen({
    super.key,
    required this.api,
    required this.locale,
    required this.onLocaleChanged,
  });

  final ApiClient api;
  final String locale;
  final ValueChanged<String> onLocaleChanged;

  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends State<AccountScreen> {
  final _emailCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  final _deviceIdCtrl = TextEditingController();
  final _deviceTokenCtrl = TextEditingController();
  final _latCtrl = TextEditingController(text: '20.0086');
  final _lngCtrl = TextEditingController(text: '73.7921');
  String? _userEmail;
  String? _authStatus;
  String? _driverStatus;

  @override
  void initState() {
    super.initState();
    _loadUser();
  }

  Future<void> _loadUser() async {
    final prefs = await SharedPreferences.getInstance();
    if (!mounted) return;
    setState(() => _userEmail = prefs.getString('user_email'));
  }

  Future<void> _signIn() async {
    try {
      final res = await widget.api.login(_emailCtrl.text.trim(), _passCtrl.text);
      if (res != null) {
        await _loadUser();
        setState(() => _authStatus = 'Signed in.');
      } else {
        setState(() => _authStatus = 'Invalid credentials.');
      }
    } catch (_) {
      setState(() => _authStatus = 'Unable to reach API.');
    }
  }

  Future<void> _useRealGps() async {
    try {
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) {
        perm = await Geolocator.requestPermission();
      }
      if (perm == LocationPermission.deniedForever || perm == LocationPermission.denied) {
        setState(() => _driverStatus = 'Location permission denied.');
        return;
      }
      final pos = await Geolocator.getCurrentPosition();
      _latCtrl.text = pos.latitude.toStringAsFixed(5);
      _lngCtrl.text = pos.longitude.toStringAsFixed(5);
      setState(() => _driverStatus = 'Device GPS locked.');
    } catch (_) {
      setState(() => _driverStatus = 'Unable to read device GPS.');
    }
  }

  Future<void> _sendDriverPing() async {
    if (_deviceIdCtrl.text.trim().isEmpty || _deviceTokenCtrl.text.trim().isEmpty) {
      setState(() => _driverStatus = 'Enter device ID and token.');
      return;
    }
    final lat = double.tryParse(_latCtrl.text) ?? 20.0086;
    final lng = double.tryParse(_lngCtrl.text) ?? 73.7921;
    try {
      final code = await widget.api.sendDriverGps(
        deviceId: _deviceIdCtrl.text.trim(),
        token: _deviceTokenCtrl.text.trim(),
        lat: lat,
        lng: lng,
      );
      setState(() => _driverStatus = code == 201 ? 'GPS ping accepted.' : 'Rejected ($code).');
    } catch (_) {
      setState(() => _driverStatus = 'Network error sending GPS ping.');
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('Language / भाषा', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
        const SizedBox(height: 8),
        SegmentedButton<String>(
          segments: const [
            ButtonSegment(value: 'en', label: Text('English')),
            ButtonSegment(value: 'hi', label: Text('हिन्दी')),
            ButtonSegment(value: 'mr', label: Text('मराठी')),
          ],
          selected: {widget.locale},
          onSelectionChanged: (s) => widget.onLocaleChanged(s.first),
        ),
        const Divider(height: 32),
        if (_userEmail != null) ...[
          Text('Signed in as $_userEmail', style: const TextStyle(fontWeight: FontWeight.w600)),
          const SizedBox(height: 8),
          OutlinedButton(
            onPressed: () async {
              await widget.api.logout();
              await _loadUser();
            },
            child: const Text('Sign out'),
          ),
        ] else ...[
          const Text('Pilgrim / Staff Sign In', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
          const SizedBox(height: 8),
          TextField(
            controller: _emailCtrl,
            decoration: const InputDecoration(labelText: 'Email', border: OutlineInputBorder()),
          ),
          const SizedBox(height: 8),
          TextField(
            controller: _passCtrl,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'Password', border: OutlineInputBorder()),
          ),
          const SizedBox(height: 10),
          ElevatedButton(onPressed: _signIn, child: const Text('Sign in')),
          if (_authStatus != null) Text(_authStatus!, style: const TextStyle(fontSize: 12)),
        ],
        const Divider(height: 32),
        const Text('Driver / Operator GPS Mode (R2)', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
        const SizedBox(height: 8),
        TextField(
          controller: _deviceIdCtrl,
          decoration: const InputDecoration(labelText: 'Device Identifier', border: OutlineInputBorder()),
        ),
        const SizedBox(height: 8),
        TextField(
          controller: _deviceTokenCtrl,
          obscureText: true,
          decoration: const InputDecoration(labelText: 'Device Token', border: OutlineInputBorder()),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(
              child: TextField(
                controller: _latCtrl,
                decoration: const InputDecoration(labelText: 'Latitude', border: OutlineInputBorder()),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: TextField(
                controller: _lngCtrl,
                decoration: const InputDecoration(labelText: 'Longitude', border: OutlineInputBorder()),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            OutlinedButton(
              onPressed: _useRealGps,
              child: const Text('Use Device GPS'),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: ElevatedButton(
                onPressed: _sendDriverPing,
                child: const Text('Transmit GPS'),
              ),
            ),
          ],
        ),
        if (_driverStatus != null) ...[
          const SizedBox(height: 8),
          Text(_driverStatus!, style: const TextStyle(fontSize: 12, color: Color(0xFF1E6B52))),
        ],
      ],
    );
  }
}
