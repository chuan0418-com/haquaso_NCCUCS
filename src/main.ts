import './styles.css';
import { App } from './ui/app';
import { registerServiceWorker } from './pwa';

const root = document.getElementById('app');
if (root) new App(root);
registerServiceWorker();
