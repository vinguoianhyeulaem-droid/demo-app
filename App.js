import { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Store from 'expo-secure-store';
import * as Media from 'expo-media-library';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import Svg, { Polyline, Circle } from 'react-native-svg';

const PROMPT = `Ảnh là khung cảnh sắp chụp chân dung (khung dọc 3:4). Gợi ý 3 dáng đứng/ngồi hợp cảnh.
Chỉ trả về JSON: {"poses":[{"name":"","tip":"cách đứng và góc cầm máy, 1-2 câu tiếng Việt",
"head":[x,y],"r":0.05,"lines":[[[x,y],[x,y]]]}]}
x,y từ 0 đến 1 theo ảnh. lines gồm thân, 2 tay, 2 chân, đặt đúng chỗ người nên đứng trong cảnh.`;

export default function App() {
  const cam = useRef(null);
  const [perm, ask] = useCameraPermissions();
  const [key, setKey] = useState('');
  const [saved, setSaved] = useState(false);
  const [poses, setPoses] = useState([]);
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => { Store.getItemAsync('dskey').then(k => { if (k) { setKey(k); setSaved(true); } }).catch(() => {}); }, []);

  async function saveKey() {
    if (!key.trim()) return;
    try { await Store.setItemAsync('dskey', key.trim()); } catch {}
    setSaved(true);
  }

  async function suggest() {
    setBusy(true);
    try {
      const p = await cam.current.takePictureAsync({ quality: 0.7 });
      const s = await manipulateAsync(p.uri, [{ resize: { width: 768 } }], { base64: true, compress: 0.6, format: SaveFormat.JPEG });
      const res = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key.trim()}` },
        body: JSON.stringify({ model: 'deepseek-flash', max_tokens: 8000, messages: [{ role: 'user', content: [
          { type: 'text', text: PROMPT },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${s.base64}` } }] }] })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Lỗi API');
      const text = data.choices[0].message.content;
      setPoses(JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)).poses);
      setI(0);
    } catch (e) { Alert.alert('Không gợi ý được', e.message); }
    setBusy(false);
  }

  async function shoot() {
    try {
      const { granted } = await Media.requestPermissionsAsync(true);
      if (!granted) return Alert.alert('Hãy cho phép lưu ảnh trong Cài đặt');
      const p = await cam.current.takePictureAsync({ quality: 1 });
      await Media.saveToLibraryAsync(p.uri);
      Alert.alert('Đã lưu ảnh');
    } catch (e) { Alert.alert('Không chụp được', e.message); }
  }

  const Btn = ({ label, onPress }) => <Pressable style={st.btn} onPress={onPress} disabled={busy}><Text style={st.btnText}>{label}</Text></Pressable>;

  if (!saved) return (
    <View style={[st.root, st.center]}>
      <Text style={st.text}>Dán API key DeepSeek</Text>
      <TextInput style={st.input} value={key} onChangeText={setKey} secureTextEntry autoCapitalize="none" autoCorrect={false} />
      <Btn label="Lưu key" onPress={saveKey} />
    </View>);
  if (!perm?.granted) return <View style={[st.root, st.center]}><Btn label="Cho phép camera" onPress={ask} /></View>;

  const pose = poses[i];
  const X = v => v * size.w, Y = v => v * size.h;
  return (
    <View style={st.root}>
      <View style={st.frame} onLayout={e => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        <CameraView ref={cam} style={StyleSheet.absoluteFill} ratio="4:3" />
        {pose && <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          <Circle cx={X(pose.head[0])} cy={Y(pose.head[1])} r={X(pose.r)} stroke="#FFD60A" strokeWidth={4} fill="none" opacity={0.7} />
          {pose.lines.map((l, n) => <Polyline key={n} points={l.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')} stroke="#FFD60A" strokeWidth={4} fill="none" opacity={0.7} />)}
        </Svg>}
      </View>
      <Text style={st.text}>{pose ? `${pose.name}: ${pose.tip}` : 'Hướng máy vào cảnh (chưa có người) rồi bấm Gợi ý dáng'}</Text>
      {busy ? <ActivityIndicator color="#FFD60A" /> : <View style={st.row}>
        <Btn label="Gợi ý dáng" onPress={suggest} />
        {poses.length > 1 && <Btn label="Dáng khác" onPress={() => setI((i + 1) % poses.length)} />}
        <Btn label="Chụp" onPress={shoot} />
      </View>}
    </View>);
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000', paddingTop: 60 },
  center: { justifyContent: 'center', padding: 24 },
  frame: { width: '100%', aspectRatio: 3 / 4 },
  text: { color: '#fff', fontSize: 16, padding: 12, textAlign: 'center' },
  input: { backgroundColor: '#fff', borderRadius: 8, padding: 12, marginBottom: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-evenly' },
  btn: { backgroundColor: '#FFD60A', borderRadius: 24, paddingVertical: 14, paddingHorizontal: 18, alignSelf: 'center' },
  btnText: { fontWeight: '700', fontSize: 16 }
});
