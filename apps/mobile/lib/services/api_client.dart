import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class ApiClient {
  static const String baseUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'https://sarthak-kumbh.onrender.com/api/v1',
  );

  Future<Map<String, dynamic>> getWithCache(String path, String cacheKey) async {
    final prefs = await SharedPreferences.getInstance();
    try {
      final res = await http
          .get(Uri.parse('$baseUrl$path'))
          .timeout(const Duration(seconds: 5));
      if (res.statusCode == 200) {
        await prefs.setString('cache_$cacheKey', res.body);
        return {
          'data': jsonDecode(res.body) as Map<String, dynamic>,
          'fromCache': false,
        };
      }
    } catch (_) {
      // Fallback to offline cache
    }

    final cached = prefs.getString('cache_$cacheKey');
    if (cached != null) {
      return {
        'data': jsonDecode(cached) as Map<String, dynamic>,
        'fromCache': true,
      };
    }
    return {'data': <String, dynamic>{}, 'fromCache': true};
  }

  Future<Map<String, dynamic>?> login(String email, String password) async {
    final res = await http
        .post(
          Uri.parse('$baseUrl/auth/login'),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({'email': email, 'password': password}),
        )
        .timeout(const Duration(seconds: 8));
    if (res.statusCode == 201 || res.statusCode == 200) {
      final body = jsonDecode(res.body) as Map<String, dynamic>;
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('access_token', body['accessToken'] as String);
      if (body['refreshToken'] != null) {
        await prefs.setString('refresh_token', body['refreshToken'] as String);
      }
      await prefs.setString('user_email', (body['user'] as Map)['email'] as String);
      return body;
    }
    return null;
  }

  Future<void> logout() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString('access_token');
    if (token != null) {
      try {
        await http.post(
          Uri.parse('$baseUrl/auth/logout'),
          headers: {'Authorization': 'Bearer $token'},
        );
      } catch (_) {}
    }
    await prefs.remove('access_token');
    await prefs.remove('refresh_token');
    await prefs.remove('user_email');
  }

  Future<bool> submitLostFound({
    required String reportKind,
    required bool isMinor,
    required String description,
    required String location,
    required String phone,
  }) async {
    final res = await http
        .post(
          Uri.parse('$baseUrl/reports/lost-found'),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'reportKind': reportKind,
            'isMinor': isMinor,
            'subjectDescription': description,
            'lastSeenLocation': location,
            'contactPhone': phone,
          }),
        )
        .timeout(const Duration(seconds: 8));
    return res.statusCode == 201 || res.statusCode == 200;
  }

  Future<int> sendDriverGps({
    required String deviceId,
    required String token,
    required double lat,
    required double lng,
    double speedKmh = 20.0,
  }) async {
    final res = await http
        .post(
          Uri.parse('$baseUrl/vehicles/positions'),
          headers: {
            'Content-Type': 'application/json',
            'x-device-token': token,
          },
          body: jsonEncode({
            'deviceIdentifier': deviceId,
            'lat': lat,
            'lng': lng,
            'speedKmh': speedKmh,
            'recordedAt': DateTime.now().toUtc().toIso8601String(),
          }),
        )
        .timeout(const Duration(seconds: 5));
    return res.statusCode;
  }
}
