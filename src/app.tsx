import { Provider } from 'react-redux';
import { store } from '@/store';
import '@/global.css';

export function rootContainer(container: React.ReactNode) {
  return <Provider store={store}>{container}</Provider>;
}
