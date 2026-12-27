import { useEffect, useRef, useState } from 'react';
import { View, KeyboardAvoidingView, ScrollView, Text, TextInput, Pressable, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Store from 'expo-secure-store';
import * as Media from 'expo-media-library';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import Svg, { Polyline, Circle } from 'react-native-svg';

const PROMPT = `Ảnh là khung cảnh sắp chụp chân dung (khung dọc 3:4). Gợi ý 3 dáng đứng/ngồi hợp cảnh.
Chỉ trả về JSON: {"poses":[{"name":"","tip":"cách đứng và góc cầm máy, 1-2 câu tiếng Việt",
"head":[x,y],"r":0.05,"lines":[[[x,y],[x,y]]]}]}
x,y từ 0 đến 1 theo ảnh. lines gồm thân, 2 tay, 2 chân, đặt đúng chỗ người nên đứng trong cảnh.`;

const PROVIDERS = {
  deepseek: { label: 'DeepSeek', model: 'deepseek-flash' },
  openai: { label: 'OpenAI GPT', model: 'gpt-4o-mini' },
  anthropic: { label: 'Claude', model: 'claude-sonnet-5-5' },
  google: { label: 'Google Gemini', model: 'gemini-3.5-flash-lite' },
};

function extractText(data, provider) {
  if (provider === 'anthropic') return data.content?.find(item => item.type === 'text')?.text || '';
  if (provider === 'openai') return data.output_text || data.output?.flatMap(item => item.content || []).find(item => item.type === 'output_text')?.text || '';
  if (provider === 'google') return data.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('') || '';
  return data.choices?.[0]?.message?.content || '';
}

async function requestSuggestion(provider, model, apiKey, base64) {
  const imageUrl = `data:image/jpeg;base64,${base64}`;
  let url;
  let headers = { 'content-type': 'application/json' };
  let body;

  if (provider === 'google') {
    url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    headers = { ...headers, 'x-goog-api-key': apiKey };
    body = { contents: [{ parts: [
      { text: PROMPT },
      { inline_data: { mime_type: 'image/jpeg', data: base64 } },
    ] }] };
  } else if (provider === 'anthropic') {
    url = 'https://api.anthropic.com/v1/messages';
    headers = { ...headers, 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' };
    body = { model, max_tokens: 8000, messages: [{ role: 'user', content: [
      { type: 'text', text: PROMPT },
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64 } },
    ] }] };
  } else if (provider === 'openai') {
    url = 'https://api.openai.com/v1/responses';
    headers = { ...headers, authorization: `Bearer ${apiKey}` };
    body = { model, max_output_tokens: 8000, input: [{ role: 'user', content: [
      { type: 'input_text', text: PROMPT },
      { type: 'input_image', image_url: imageUrl },
    ] }] };
  } else {
    url = 'https://api.deepseek.com/chat/completions';
    headers = { ...headers, authorization: `Bearer ${apiKey}` };
    body = { model, max_tokens: 8000, messages: [{ role: 'user', content: [
      { type: 'text', text: PROMPT },
      { type: 'image_url', image_url: { url: imageUrl } },
    ] }] };
  }

  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`Lỗi ${res.status} từ ${PROVIDERS[provider].label}. Kiểm tra mã model, quyền truy cập và hạn mức API.`);
  const data = await res.json();
  return extractText(data, provider);
}

export default function App() {
  const cam = useRef(null);
  const form = useRef(null);
  const fields = useRef({ height: 0, focused: null });

  function revealField() {
    const { height, focused } = fields.current;
    const layout = fields.current[focused];
    if (!height || !layout) return;
    const y = Math.max(0, layout.y - (height - layout.height) / 2);
    form.current?.scrollTo({ y, animated: false });
  }

  function fieldProps(name) {
    return {
      onFocus: () => {
        fields.current.focused = name;
        revealField();
      },
      onBlur: () => {
        if (fields.current.focused === name) fields.current.focused = null;
      },
      onLayout: ({ nativeEvent }) => {
        fields.current[name] = nativeEvent.layout;
        if (fields.current.focused === name) revealField();
      },
    };
  }
  const [perm, ask] = useCameraPermissions();
  const [provider, setProvider] = useState('deepseek');
  const [key, setKey] = useState('');
  const [model, setModel] = useState('');
  const [loading, setLoading] = useState(true);
  const config = useRef({ keys: {}, models: {} });
  const [saved, setSaved] = useState(false);
  const [poses, setPoses] = useState([]);
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });

  function selectProvider(next) {
    setProvider(next);
    setKey(config.current.keys[next] || '');
    setModel(config.current.models[next] || '');
  }

  useEffect(() => {
    (async () => {
      try {
        const selected = await Store.getItemAsync('aiProvider');
        const active = Object.keys(PROVIDERS).includes(selected) ? selected : 'deepseek';
        const keys = JSON.parse(await Store.getItemAsync('aiKeys') || '{}');
        const models = JSON.parse(await Store.getItemAsync('aiModels') || '{}');
        if (!keys.deepseek) keys.deepseek = await Store.getItemAsync('dskey') || '';
        config.current = { keys, models };
        selectProvider(active);
        setSaved(Boolean(keys[active]));
      } catch {
        Alert.alert('Không thể đọc cấu hình AI đã lưu.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function saveKey() {
    if (!key.trim()) return Alert.alert('Hãy nhập API key.');
    const id = provider === 'google' ? model.trim().replace(/^models\//, '') : model.trim();
    if (model.trim() && !/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/.test(id)) {
      return Alert.alert('Hãy nhập mã model, không nhập tên hiển thị hoặc URL.');
    }
    setBusy(true);
    try {
      const keys = { ...config.current.keys, [provider]: key.trim() };
      const models = { ...config.current.models, [provider]: id };
      await Store.setItemAsync('aiKeys', JSON.stringify(keys));
      await Store.setItemAsync('aiModels', JSON.stringify(models));
      await Store.setItemAsync('aiProvider', provider);
      config.current = { keys, models };
      selectProvider(provider);
      setPoses([]);
      setI(0);
      setSaved(true);
    } catch {
      Alert.alert('Không lưu được cấu hình AI. Hãy thử lại.');
    } finally {
      setBusy(false);
    }
  }

  async function suggest() {
    setBusy(true);
    try {
      const p = await cam.current.takePictureAsync({ quality: 0.7 });
      const s = await manipulateAsync(p.uri, [{ resize: { width: 768 } }], { base64: true, compress: 0.6, format: SaveFormat.JPEG });
      const text = await requestSuggestion(provider, model || PROVIDERS[provider].model, key.trim(), s.base64);
      const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
      setPoses(json.poses || []);
      setI(0);
    } catch (e) {
      Alert.alert('Không gợi ý được', e.message);
    }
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

  if (loading) return <ActivityIndicator style={st.root} color="#FFD60A" />;
  if (!saved) return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: '#000' }} behavior="padding">
      <ScrollView ref={form} style={{ flex: 1 }} contentContainerStyle={[st.center, { flexGrow: 1 }]}
        contentInsetAdjustmentBehavior="always" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        onLayout={({ nativeEvent }) => {
          fields.current.height = nativeEvent.layout.height;
          revealField();
        }}>
        <Text style={st.text}>Chọn AI và dán API key</Text>
        <View style={st.providerRow}>
          {Object.entries(PROVIDERS).map(([id, item]) => <Pressable key={id} disabled={busy || provider === id} style={[st.provider, provider === id && st.providerActive]} onPress={() => selectProvider(id)}>
            <Text style={st.btnText}>{item.label}</Text>
          </Pressable>)}
        </View>
        <TextInput key={provider} {...fieldProps('key')} editable={!busy} style={st.input} value={key} onChangeText={setKey} secureTextEntry autoCapitalize="none" autoCorrect={false} placeholderTextColor="#666" placeholder={`${PROVIDERS[provider].label} API key`} />
        <Text style={st.text}>Mã model đọc ảnh (tùy chọn)</Text>
        <TextInput {...fieldProps('model')} editable={!busy} style={st.input} value={model} onChangeText={setModel} autoCapitalize="none" autoCorrect={false} clearButtonMode="while-editing" placeholderTextColor="#666" placeholder={`Mặc định: ${PROVIDERS[provider].model}`} />
        <Btn label="Lưu và dùng" onPress={saveKey} />
      </ScrollView>
    </KeyboardAvoidingView>);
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
        {!busy && <Pressable style={st.changeAI} onPress={() => setSaved(false)}><Text style={st.text}>Đổi AI · {PROVIDERS[provider].label}</Text></Pressable>}
      </View>
      <Text style={st.text}>{pose ? `${pose.name}: ${pose.tip}` : 'Hướng máy vào cảnh rồi bấm Gợi ý dáng'}</Text>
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
  changeAI: { position: 'absolute', right: 8, bottom: 8, borderRadius: 22, backgroundColor: '#000a' },
  text: { color: '#fff', fontSize: 16, padding: 12, textAlign: 'center' },
  input: { backgroundColor: '#fff', color: '#111', fontSize: 16, borderRadius: 8, padding: 12, marginBottom: 16 },
  providerRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  provider: { backgroundColor: '#aaa', borderRadius: 20, paddingVertical: 12, paddingHorizontal: 10 },
  providerActive: { backgroundColor: '#FFD60A' },
  row: { flexDirection: 'row', justifyContent: 'space-evenly' },
  btn: { backgroundColor: '#FFD60A', borderRadius: 24, paddingVertical: 14, paddingHorizontal: 18, alignSelf: 'center' },
  btnText: { fontWeight: '700', fontSize: 16 },
});
