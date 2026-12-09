import './styles/tokens.css';
import './styles/base.css';
import { mount } from 'svelte';
import { initTheme } from './lib/theme.svelte';
import App from './App.svelte';

initTheme();

const app = mount(App, { target: document.getElementById('app')! });

export default app;
