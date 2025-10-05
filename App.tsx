
import React, { useState, useCallback, useRef } from 'react';
import { CustomizationParams, DesignStyle, ColorPalette } from './types';
import { generateMossWall } from './services/geminiService';

// Type definitions for JSPDF and HTML2Canvas from CDN
declare const jspdf: any;
declare const html2canvas: any;

// --- Helper & UI Components (defined outside main App to prevent re-creation on re-render) ---

const icons = {
  upload: <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" x2="12" y1="3" y2="15" /></svg>,
  sparkles: <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a6.364 6.364 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg>,
  download: <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" x2="12" y1="15" y2="3" /></svg>,
  pdf: <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14 2 14 8 20 8" /><path d="M10 12v-1h2a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1h-1a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1h2" /><path d="M15 12h1a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-1" /></svg>,
  share: <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline points="16 6 12 2 8 6" /><line x1="12" x2="12" y1="2" y2="15" /></svg>,
};

const Loader: React.FC = () => (
  <div className="absolute inset-0 bg-gray-900 bg-opacity-75 flex flex-col items-center justify-center z-50">
    <div className="w-16 h-16 border-4 border-dashed rounded-full animate-spin border-emerald-400"></div>
    <p className="text-white text-lg mt-4">Generating your moss wall...</p>
    <p className="text-gray-400 text-sm mt-1">This can take up to a minute.</p>
  </div>
);

const BeforeAfterSlider: React.FC<{ before: string; after: string }> = ({ before, after }) => {
  const [sliderPosition, setSliderPosition] = useState(50);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMove = (clientX: number) => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
      const percent = Math.round((x / rect.width) * 100);
      setSliderPosition(percent);
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => handleMove(e.clientX);
  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => handleMove(e.touches[0].clientX);

  return (
    <div ref={containerRef} onMouseMove={handleMouseMove} onTouchMove={handleTouchMove} className="relative w-full aspect-video select-none cursor-ew-resize rounded-lg overflow-hidden group">
      <img src={before} alt="Original Wall" className="absolute inset-0 w-full h-full object-cover" draggable={false} />
      <div className="absolute inset-0 w-full h-full" style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}>
        <img src={after} alt="Moss Wall Design" className="absolute inset-0 w-full h-full object-cover" draggable={false} />
      </div>
      <div className="absolute inset-0 w-full h-full pointer-events-none">
        <div className="absolute top-0 bottom-0 bg-white w-1 transition-opacity duration-300 opacity-50 group-hover:opacity-100" style={{ left: `${sliderPosition}%`, transform: 'translateX(-50%)' }}>
          <div className="absolute top-1/2 -translate-y-1/2 -left-4 bg-white rounded-full h-8 w-8 flex items-center justify-center shadow-lg">
            <svg className="w-5 h-5 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 9l4-4 4 4m0 6l-4 4-4-4"></path></svg>
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Main Application ---
const App: React.FC = () => {
  const [isStudioMode, setStudioMode] = useState(false);
  const [originalImage, setOriginalImage] = useState<{ data: string; type: string } | null>(null);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [params, setParams] = useState<CustomizationParams>({
    style: DesignStyle.Organic,
    density: 50,
    color: ColorPalette.Forest,
    scale: 50,
  });

  const pdfExportRef = useRef<HTMLDivElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64String = (event.target?.result as string).split(',')[1];
        setOriginalImage({ data: base64String, type: file.type });
        setGeneratedImage(null);
        setError(null);
      };
      reader.readAsDataURL(file);
    }
  };
  
  const handleGenerate = useCallback(async () => {
    if (!originalImage) return;
    setIsLoading(true);
    setError(null);
    try {
      const result = await generateMossWall(originalImage.data, originalImage.type, params);
      setGeneratedImage(result);
    } catch (err: any) {
      setError(err.message || 'An unknown error occurred.');
    } finally {
      setIsLoading(false);
    }
  }, [originalImage, params]);

  const handleRandomize = () => {
    // A simple randomize function to get a new variation.
    // In a real app this might use a random seed if the API supported it.
    // For now, we just re-trigger generation.
    handleGenerate();
  };

  const handleDownload = () => {
    if (!generatedImage) return;
    const link = document.createElement('a');
    link.href = `data:image/png;base64,${generatedImage}`;
    link.download = 'livwalls_design.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  const handleExportPdf = async () => {
    if (!pdfExportRef.current || !generatedImage) return;
    setIsLoading(true);
    try {
        const { jsPDF } = jspdf;
        const canvas = await html2canvas(pdfExportRef.current, {
            scale: 2,
            backgroundColor: '#111827',
        });
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
        pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
        pdf.save("livwalls_project_summary.pdf");
    } catch (e) {
        setError("Failed to generate PDF.");
        console.error(e);
    } finally {
        setIsLoading(false);
    }
  };

  const renderLandingPage = () => (
    <>
      <div className="relative text-white text-center py-40 px-4 bg-gray-900">
        <div className="absolute inset-0 bg-cover bg-center opacity-30" style={{ backgroundImage: "url(https://picsum.photos/seed/mossbg/1920/1080)" }}></div>
        <div className="relative z-10">
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight">Visualize Nature on Your Walls</h1>
          <p className="mt-4 text-lg md:text-xl max-w-2xl mx-auto text-gray-300">
            Use the power of AI to see how a stunning moss wall could transform your space. Upload a photo and let your creativity grow.
          </p>
          <button
            onClick={() => setStudioMode(true)}
            className="mt-8 px-8 py-4 bg-emerald-500 hover:bg-emerald-600 rounded-lg font-semibold text-lg transition-transform transform hover:scale-105"
          >
            Transform Your Wall Now
          </button>
        </div>
      </div>
      
      <div className="py-20 bg-gray-800 text-white">
        <h2 className="text-4xl font-bold text-center mb-12">How It Works</h2>
        <div className="container mx-auto grid md:grid-cols-3 gap-12 px-4 text-center">
          <div className="flex flex-col items-center">
            <div className="bg-gray-700 p-6 rounded-full mb-4">{icons.upload}</div>
            <h3 className="text-2xl font-semibold mb-2">1. Upload a Photo</h3>
            <p className="text-gray-400">Snap a picture of your wall. For best results, use a clear, well-lit, straight-on photo.</p>
          </div>
          <div className="flex flex-col items-center">
            <div className="bg-gray-700 p-6 rounded-full mb-4">{icons.sparkles}</div>
            <h3 className="text-2xl font-semibold mb-2">2. Design with AI</h3>
            <p className="text-gray-400">Choose a style, adjust colors, density, and let our AI generate a photorealistic moss design in seconds.</p>
          </div>
          <div className="flex flex-col items-center">
            <div className="bg-gray-700 p-6 rounded-full mb-4">{icons.download}</div>
            <h3 className="text-2xl font-semibold mb-2">3. Export & Share</h3>
            <p className="text-gray-400">Download your high-resolution design, compare before and after, and share your vision.</p>
          </div>
        </div>
      </div>

      <div className="py-20 bg-gray-900 text-white">
         <h2 className="text-4xl font-bold text-center mb-12">Design Gallery</h2>
         <div className="container mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 px-4">
            {[1, 2, 3, 4, 5, 6].map(i => (
                <div key={i} className="aspect-square rounded-lg overflow-hidden group">
                    <img src={`https://picsum.photos/seed/moss${i}/600/600`} alt={`Moss wall design ${i}`} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"/>
                </div>
            ))}
         </div>
      </div>
    </>
  );

  const renderDesignStudio = () => (
    <div className="min-h-screen bg-gray-900 text-white p-4 md:p-8 flex flex-col">
       {isLoading && <Loader />}
      {!originalImage ? (
        <div className="flex-grow flex flex-col items-center justify-center text-center">
          <h2 className="text-4xl font-bold mb-4">Design Studio</h2>
          <p className="text-gray-400 mb-8 max-w-md">Upload a photo of your wall to begin the transformation. Good lighting and a straight-on angle work best!</p>
          <label className="cursor-pointer bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 px-6 rounded-lg transition-all duration-300 flex items-center gap-2">
            {icons.upload} Upload Image
            <input type="file" accept="image/jpeg,image/png,image/heic" className="hidden" onChange={handleImageUpload} />
          </label>
        </div>
      ) : (
        <div className="flex-grow grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Control Panel */}
          <div className="lg:col-span-1 bg-gray-800 rounded-lg p-6 space-y-6 overflow-y-auto">
            <h3 className="text-2xl font-bold border-b border-gray-700 pb-4">Customize Your Design</h3>
            
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Design Style</label>
              <div className="grid grid-cols-2 gap-2">
                {Object.values(DesignStyle).map(style => (
                  <button key={style} onClick={() => setParams(p => ({ ...p, style }))} className={`px-3 py-2 text-sm rounded-md transition-colors ${params.style === style ? 'bg-emerald-500 text-white' : 'bg-gray-700 hover:bg-gray-600'}`}>{style}</button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Color Palette</label>
               <div className="grid grid-cols-2 gap-2">
                {Object.values(ColorPalette).map(color => (
                  <button key={color} onClick={() => setParams(p => ({ ...p, color }))} className={`px-3 py-2 text-sm rounded-md transition-colors ${params.color === color ? 'bg-emerald-500 text-white' : 'bg-gray-700 hover:bg-gray-600'}`}>{color}</button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="density" className="block text-sm font-medium text-gray-300 mb-2">Moss Density ({params.density}%)</label>
              <input id="density" type="range" min="0" max="100" value={params.density} onChange={e => setParams(p => ({ ...p, density: +e.target.value }))} className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-emerald-500" />
            </div>

            {(params.style === DesignStyle.Organic || params.style === DesignStyle.Geometric) &&
              <div>
                <label htmlFor="scale" className="block text-sm font-medium text-gray-300 mb-2">Pattern Scale ({params.scale}%)</label>
                <input id="scale" type="range" min="0" max="100" value={params.scale} onChange={e => setParams(p => ({ ...p, scale: +e.target.value }))} className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-emerald-500" />
              </div>
            }

            <div className="pt-4 border-t border-gray-700 space-y-3">
               <button onClick={handleGenerate} className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-bold py-3 px-4 rounded-lg flex items-center justify-center gap-2 transition-transform transform hover:scale-105">
                 {icons.sparkles} {generatedImage ? 'Regenerate Design' : 'Generate Design'}
               </button>
               <button onClick={handleRandomize} className="w-full bg-gray-600 hover:bg-gray-500 text-white font-bold py-3 px-4 rounded-lg flex items-center justify-center gap-2">
                 Generate New Variation
               </button>
            </div>
            
            <button onClick={() => setOriginalImage(null)} className="w-full text-center text-sm text-gray-400 hover:text-white mt-4">Upload a different image</button>
          </div>
          
          {/* Image Viewer */}
          <div className="lg:col-span-2 flex flex-col">
            {error && <div className="bg-red-500 text-white p-4 rounded-lg mb-4">{error}</div>}
            <div className="flex-grow bg-gray-800 rounded-lg p-4 flex items-center justify-center relative">
                <BeforeAfterSlider 
                    before={`data:${originalImage.type};base64,${originalImage.data}`}
                    after={generatedImage ? `data:image/png;base64,${generatedImage}` : `data:${originalImage.type};base64,${originalImage.data}`}
                />
            </div>
             {generatedImage && (
                <div className="mt-4 flex flex-wrap gap-3 items-center justify-center">
                    <button onClick={handleDownload} className="bg-gray-700 hover:bg-gray-600 text-white font-semibold py-2 px-4 rounded-lg flex items-center gap-2">{icons.download} Download</button>
                    <button onClick={handleExportPdf} className="bg-gray-700 hover:bg-gray-600 text-white font-semibold py-2 px-4 rounded-lg flex items-center gap-2">{icons.pdf} Export PDF</button>
                     <a href="https://pinterest.com/pin/create/button/" target="_blank" rel="noopener noreferrer" className="bg-gray-700 hover:bg-gray-600 text-white font-semibold py-2 px-4 rounded-lg flex items-center gap-2">{icons.share} Share to Pinterest</a>
                </div>
             )}
          </div>
        </div>
      )}
      
      {/* Hidden element for PDF export */}
      <div className="absolute -left-[9999px] top-0">
          <div ref={pdfExportRef} className="p-10 bg-gray-900 text-white w-[800px]">
            <h1 className="text-3xl font-bold mb-4">LivWalls Project Summary</h1>
            <div className="grid grid-cols-2 gap-4 mb-6">
                <img src={originalImage ? `data:${originalImage.type};base64,${originalImage.data}`: ''} alt="Original" className="w-full rounded" />
                <img src={generatedImage ? `data:image/png;base64,${generatedImage}`: ''} alt="Generated" className="w-full rounded" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Design Parameters</h2>
            <ul className="list-disc list-inside text-gray-300">
                <li>Style: {params.style}</li>
                <li>Color Palette: {params.color}</li>
                <li>Moss Density: {params.density}%</li>
                {(params.style === DesignStyle.Organic || params.style === DesignStyle.Geometric) && <li>Pattern Scale: {params.scale}%</li>}
            </ul>
             <p className="text-xs text-gray-500 mt-6">Generated with LivWalls AI Visualizer</p>
          </div>
      </div>

    </div>
  );

  return (
    <div className="bg-gray-900 min-h-screen">
      <header className="bg-gray-900/80 backdrop-blur-sm text-white sticky top-0 z-50">
        <nav className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="text-2xl font-bold tracking-wider cursor-pointer" onClick={() => setStudioMode(false)}>
            <span className="text-emerald-400">Liv</span>Walls
          </div>
          <button
            onClick={() => setStudioMode(true)}
            className="border border-emerald-500 text-emerald-500 hover:bg-emerald-500 hover:text-white font-semibold px-5 py-2 rounded-lg transition-colors"
          >
            Design Studio
          </button>
        </nav>
      </header>

      <main>
        {isStudioMode ? renderDesignStudio() : renderLandingPage()}
      </main>
      
      <footer className="bg-gray-900 text-gray-400 text-center p-6 border-t border-gray-800">
        <p>&copy; {new Date().getFullYear()} LivWalls. AI-powered nature brought to life.</p>
      </footer>
    </div>
  );
};

export default App;
