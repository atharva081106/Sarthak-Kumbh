import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:url_launcher/url_launcher.dart';
import 'screens/account_screen.dart';
import 'screens/services_screen.dart';
import 'services/api_client.dart';

void main() {
  runApp(const SarthakKumbhApp());
}

class SarthakKumbhApp extends StatefulWidget {
  const SarthakKumbhApp({super.key});

  @override
  State<SarthakKumbhApp> createState() => _SarthakKumbhAppState();
}

class _SarthakKumbhAppState extends State<SarthakKumbhApp> {
  String _locale = 'en';

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'SARTHAK कुंभ',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        scaffoldBackgroundColor: const Color(0xFFFAF8F3),
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFFD94F21),
          surface: const Color(0xFFFFFFFF),
        ),
        appBarTheme: const AppBarTheme(
          backgroundColor: Color(0xFFFFFFFF),
          foregroundColor: Color(0xFF141210),
          elevation: 0,
        ),
      ),
      home: PilgrimShell(
        locale: _locale,
        onLocaleChanged: (c) => setState(() => _locale = c),
      ),
    );
  }
}

class PilgrimShell extends StatefulWidget {
  const PilgrimShell({
    super.key,
    required this.locale,
    required this.onLocaleChanged,
  });

  final String locale;
  final ValueChanged<String> onLocaleChanged;

  @override
  State<PilgrimShell> createState() => _PilgrimShellState();
}

class _PilgrimShellState extends State<PilgrimShell> {
  final ApiClient _api = ApiClient();
  int _tabIndex = 0;
  bool _fromCache = false;
  List<dynamic> _destinations = [];
  List<dynamic> _routes = [];
  List<dynamic> _roadEvents = [];
  List<dynamic> _nearby = [];
  final Set<String> _savedSlugs = {};

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getStringList('saved_slugs') ?? [];
    if (mounted) setState(() => _savedSlugs.addAll(saved));

    final destRes = await _api.getWithCache('/destinations', 'destinations');
    final routeRes = await _api.getWithCache('/routes', 'routes');
    final roadRes = await _api.getWithCache('/road-events', 'road_events');
    final nearRes = await _api.getWithCache('/nearby?lat=20.0086&lng=73.7921', 'nearby');

    if (!mounted) return;
    setState(() {
      _destinations = ((destRes['data'] as Map)['items'] as List?) ?? [];
      _routes = ((routeRes['data'] as Map)['items'] as List?) ?? [];
      _roadEvents = ((roadRes['data'] as Map)['items'] as List?) ?? [];
      _nearby = ((nearRes['data'] as Map)['items'] as List?) ?? [];
      _fromCache = (destRes['fromCache'] as bool) || (routeRes['fromCache'] as bool);
    });
  }

  Future<void> _toggleSave(String slug) async {
    final prefs = await SharedPreferences.getInstance();
    setState(() {
      if (_savedSlugs.contains(slug)) {
        _savedSlugs.remove(slug);
      } else {
        _savedSlugs.add(slug);
      }
    });
    await prefs.setStringList('saved_slugs', _savedSlugs.toList());
  }

  String _pickText(Map<String, dynamic> item, String baseKey) {
    final key = '${baseKey}_${widget.locale}';
    return (item[key] as String?) ?? (item['${baseKey}_en'] as String?) ?? '';
  }

  @override
  Widget build(BuildContext context) {
    final pages = [
      _buildHome(),
      _buildExplore(),
      _buildTransport(),
      ServicesScreen(api: _api, locale: widget.locale),
      AccountScreen(
        api: _api,
        locale: widget.locale,
        onLocaleChanged: widget.onLocaleChanged,
      ),
    ];

    return Scaffold(
      appBar: AppBar(
        title: const Text('SARTHAK कुंभ', style: TextStyle(fontWeight: FontWeight.bold)),
        actions: [
          TextButton.icon(
            onPressed: () => launchUrl(Uri(scheme: 'tel', path: '112')),
            icon: const Icon(Icons.phone_in_talk, color: Color(0xFFD94F21), size: 18),
            label: const Text(
              '112 SOS',
              style: TextStyle(color: Color(0xFFD94F21), fontWeight: FontWeight.bold),
            ),
          ),
        ],
      ),
      body: Column(
        children: [
          if (_fromCache)
            Container(
              width: double.infinity,
              color: const Color(0xFFF2EDE3),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: const Text(
                'Offline mode: showing cached data.',
                style: TextStyle(fontSize: 12, color: Color(0xFF524E48)),
              ),
            ),
          Expanded(child: pages[_tabIndex]),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tabIndex,
        onDestinationSelected: (i) => setState(() => _tabIndex = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.home_outlined), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.map_outlined), label: 'Explore'),
          NavigationDestination(icon: Icon(Icons.directions_bus_outlined), label: 'Transport'),
          NavigationDestination(icon: Icon(Icons.medical_services_outlined), label: 'Services'),
          NavigationDestination(icon: Icon(Icons.person_outline), label: 'Account'),
        ],
      ),
    );
  }

  Widget _buildHome() {
    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text(
            'Verified Temples & Ghats',
            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
          ),
          const SizedBox(height: 10),
          ..._destinations.map((raw) {
            final d = raw as Map<String, dynamic>;
            final slug = d['slug'] as String? ?? '';
            final isSaved = _savedSlugs.contains(slug);
            return Card(
              elevation: 0,
              margin: const EdgeInsets.only(bottom: 10),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
                side: const BorderSide(color: Color(0xFFE3DACB)),
              ),
              child: ListTile(
                title: Text(_pickText(d, 'name'), style: const TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text('${d['category']} · ${d['zone']} · ${d['source_name']}'),
                trailing: IconButton(
                  icon: Icon(isSaved ? Icons.bookmark : Icons.bookmark_border, color: const Color(0xFFD94F21)),
                  onPressed: () => _toggleSave(slug),
                ),
              ),
            );
          }),
        ],
      ),
    );
  }

  void _showPlaceSheet(Map<String, dynamic> d) {
    showModalBottomSheet(
      context: context,
      backgroundColor: const Color(0xFFFAF8F3),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '${d['category'] ?? 'Site'} · ${d['zone'] ?? 'Nashik'}'.toUpperCase(),
              style: const TextStyle(fontSize: 11, color: Color(0xFFD94F21), fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 6),
            Text(
              _pickText(d, 'name'),
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Color(0xFF141210)),
            ),
            const SizedBox(height: 6),
            Text(
              _pickText(d, 'description'),
              style: const TextStyle(fontSize: 13, color: Color(0xFF524E48)),
              maxLines: 3,
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 10),
            Text(
              'Source: ${d['source_name'] ?? 'Verified Directory'}',
              style: const TextStyle(fontSize: 11, color: Color(0xFF7C766E)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildExplore() {
    final markers = _destinations
        .where((raw) => (raw as Map)['lat'] != null && raw['lng'] != null)
        .map((raw) {
      final d = raw as Map<String, dynamic>;
      final cat = (d['category'] as String? ?? '').toLowerCase();
      final icon = cat.contains('ghat')
          ? Icons.water
          : cat.contains('temple')
              ? Icons.temple_hindu
              : Icons.location_on;
      return Marker(
        point: LatLng((d['lat'] as num).toDouble(), (d['lng'] as num).toDouble()),
        width: 36,
        height: 36,
        child: GestureDetector(
          onTap: () => _showPlaceSheet(d),
          child: CircleAvatar(
            backgroundColor: const Color(0xFFD94F21),
            radius: 16,
            child: Icon(icon, color: Colors.white, size: 18),
          ),
        ),
      );
    }).toList();

    return Column(
      children: [
        SizedBox(
          height: 260,
          child: FlutterMap(
            options: const MapOptions(
              initialCenter: LatLng(20.0059, 73.7898),
              initialZoom: 11.5,
            ),
            children: [
              TileLayer(
                urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                userAgentPackageName: 'in.sarthakkumbh.app',
              ),
              MarkerLayer(markers: markers),
            ],
          ),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              const Text('Nearest Essential Help (from Ramkund)', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
              const SizedBox(height: 8),
              ..._nearby.map((raw) {
                final n = raw as Map<String, dynamic>;
                return Card(
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                    side: const BorderSide(color: Color(0xFFE3DACB)),
                  ),
                  child: ListTile(
                    leading: const Icon(Icons.directions_walk, color: Color(0xFFD94F21)),
                    title: Text(_pickText(n, 'name')),
                    subtitle: Text('${n['distance_m']}m · ~${n['walk_mins']} min walk · ${n['address']}'),
                  ),
                );
              }),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildTransport() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text('Citilinc & MSRTC Routes', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
        const SizedBox(height: 8),
        ..._routes.map((raw) {
          final r = raw as Map<String, dynamic>;
          return Card(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
              side: const BorderSide(color: Color(0xFFE3DACB)),
            ),
            child: ListTile(
              leading: const Icon(Icons.directions_bus, color: Color(0xFF141210)),
              title: Text('${r['route_code']} — ${_pickText(r, 'name')}'),
              subtitle: Text('${r['origin_name']} → ${r['destination_name']}'),
            ),
          );
        }),
        const SizedBox(height: 16),
        const Text('Active Road Events', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
        const SizedBox(height: 8),
        if (_roadEvents.isEmpty) const Text('No active road closures reported.'),
        ..._roadEvents.map((raw) {
          final ev = raw as Map<String, dynamic>;
          return ListTile(
            title: Text(ev['title'] as String? ?? ''),
            subtitle: Text(ev['description'] as String? ?? ''),
          );
        }),
      ],
    );
  }
}
