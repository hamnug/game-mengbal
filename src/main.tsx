import { createRoot } from 'react-dom/client';
import '@fontsource/sedgwick-ave-display/400.css';
import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/barlow-condensed/800-italic.css';
import './styles.css';
import './tarkam.css';
import { App } from './App';
import { installMenuNav } from './game/controls/menuNav';

installMenuNav();
// Tekstur jersey dan grafiti dilukis ke canvas, jadi font harus siap lebih dulu.
const fonts = ['400 40px "Sedgwick Ave Display"', '800 40px "Barlow Condensed"', '700 20px "Barlow Condensed"'];
void Promise.allSettled(fonts.map((f) => document.fonts.load(f))).then(() => {
  createRoot(document.getElementById('root')!).render(<App />);
});
