import React from 'react';
import ReactDOM from 'react-dom/client';
import {boot} from './setup/runtime';
import Setup from './setup/Setup';
import './setup/setup.css';
import './styles.css';

type BootState = {failed: boolean};
class AppErrorBoundary extends React.Component<{children: React.ReactNode}, BootState> {
  state: BootState = {failed: false};
  static getDerivedStateFromError(): BootState {return {failed: true};}
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Contract Vault render failed', error, info);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <main style={{minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#f5f8f7', color: '#243b3a', fontFamily: 'system-ui, sans-serif'}}>
      <section role="alert" style={{maxWidth: 480, padding: 32, borderRadius: 16, background: '#fff', border: '1px solid #dce7e4'}}>
        <h1 style={{marginTop: 0}}>Contract Vault could not start</h1>
        <p>An application error occurred. Your saved data has not been deleted. Reload the page to retry.</p>
        <button type="button" onClick={() => window.location.reload()} style={{border: 0, borderRadius: 8, padding: '12px 18px', background: '#087f75', color: 'white', cursor: 'pointer'}}>Reload workspace</button>
      </section>
    </main>;
  }
}

const root = document.getElementById('root');
if (!root) throw new Error('Contract Vault mount element #root is missing');
const view=ReactDOM.createRoot(root);
async function start(){
 const configured=await boot();
 const Screen=configured?(await import('./App')).default:Setup;
 view.render(<React.StrictMode><AppErrorBoundary><Screen /></AppErrorBoundary></React.StrictMode>);
}
start().catch(()=>view.render(<Setup failed/>));
