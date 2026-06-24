import React, {useRef} from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useColorScheme,
  Dimensions,
} from 'react-native';
import {WebView} from 'react-native-webview';
import * as THREE from 'three';

const {width, height} = Dimensions.get('window');

// Build Three.js scene info to pass into the WebView
const threeVersion = THREE.REVISION;

const threejsHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #0a0a1a; overflow: hidden; }
    canvas { display: block; }
    #info {
      position: absolute;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      color: #88aaff;
      font-family: monospace;
      font-size: 12px;
      text-align: center;
      pointer-events: none;
    }
  </style>
</head>
<body>
  <div id="info">Three.js r${threeVersion} — Rotating Cube</div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
  <script>
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a1a);

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 3;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    document.body.appendChild(renderer.domElement);

    // Cube
    const geometry = new THREE.BoxGeometry(1.5, 1.5, 1.5);
    const material = new THREE.MeshPhongMaterial({
      color: 0x4466ff,
      emissive: 0x112244,
      shininess: 100,
      wireframe: false,
    });
    const cube = scene.add(new THREE.Mesh(geometry, material));
    const mesh = scene.children[0];

    // Wireframe overlay
    const wireGeo = new THREE.EdgesGeometry(geometry);
    const wireMat = new THREE.LineBasicMaterial({ color: 0x88aaff, linewidth: 1 });
    const wireframe = new THREE.LineSegments(wireGeo, wireMat);
    mesh.add(wireframe);

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);

    const pointLight = new THREE.PointLight(0x4488ff, 2, 10);
    pointLight.position.set(3, 3, 3);
    scene.add(pointLight);

    const pointLight2 = new THREE.PointLight(0xff4488, 1.5, 10);
    pointLight2.position.set(-3, -3, -3);
    scene.add(pointLight2);

    // Stars
    const starsGeo = new THREE.BufferGeometry();
    const starsCount = 800;
    const positions = new Float32Array(starsCount * 3);
    for (let i = 0; i < starsCount * 3; i++) {
      positions[i] = (Math.random() - 0.5) * 30;
    }
    starsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const starsMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.05 });
    scene.add(new THREE.Points(starsGeo, starsMat));

    function animate() {
      requestAnimationFrame(animate);
      mesh.rotation.x += 0.008;
      mesh.rotation.y += 0.012;
      renderer.render(scene, camera);
    }
    animate();

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
  </script>
</body>
</html>
`;

function App(): React.JSX.Element {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0a0a1a" />
      <View style={styles.header}>
        <Text style={styles.title}>Falcons Gun</Text>
        <Text style={styles.subtitle}>Three.js r{threeVersion} · React Native</Text>
      </View>
      <WebView
        style={styles.webview}
        source={{html: threejsHtml}}
        originWhitelist={['*']}
        javaScriptEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a1a',
  },
  header: {
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#0a0a1a',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#88aaff',
    letterSpacing: 2,
  },
  subtitle: {
    fontSize: 12,
    color: '#445577',
    marginTop: 2,
    fontFamily: 'monospace',
  },
  webview: {
    flex: 1,
    backgroundColor: '#0a0a1a',
  },
});

export default App;
