import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './styles/auth.css';
import { ToastContainer } from "react-toastify";
import 'react-toastify/dist/ReactToastify.css';
import App from './App';
import "./styles/theme.css";
import "./styles/brand.css";
import {
  ThemeProvider,
} from "./context/ThemeContext";
ReactDOM.createRoot(document.getElementById('root')).render(
<ThemeProvider>

  <BrowserRouter>

    <App />
      <ToastContainer
    position="top-right"

  autoClose={3000}

  hideProgressBar={false}

  newestOnTop

  closeOnClick

  pauseOnHover

  draggable

  theme="dark"    />
  </BrowserRouter>

</ThemeProvider>
);