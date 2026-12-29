import { createApp } from 'vue'
import App from './App.vue'
import { reveal } from './directives'
import router from './router'
import './styles/main.css'

createApp(App).use(router).directive('reveal', reveal).mount('#app')
