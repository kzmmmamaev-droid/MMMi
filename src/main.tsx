import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import MonsterPreview from './components/MonsterPreview';
import './index.css';

createRoot(document.getElementById('root')!).render(new URLSearchParams(location.search).has('monsters')?<MonsterPreview/>:<App/>);
