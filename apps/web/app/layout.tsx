import '@fontsource/source-serif-4/latin-600.css';
import '@fontsource/source-sans-3/latin-400.css';
import '@fontsource/source-sans-3/latin-600.css';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import './library.css';

export const metadata={title:'Your videos · Narratoon',description:'Your local video library'};
export default function Root({children}:{children:React.ReactNode}){
  return <html lang="en"><body>{children}</body></html>;
}
