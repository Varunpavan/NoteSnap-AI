
import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  BookOpen,
  History,
  FileText,
  Plus,
  ChevronLeft,
  Search,
  Clock,
  Award,
  Trash2,
  Info,
  Layers,
  Sparkles,
  Zap,
  Eye,
  CheckCircle2,
  LayoutGrid,
  Settings
} from 'lucide-react';
import { marked } from 'marked';
import { NoteEntry, ProcessingStep, ProcessingState } from './types';
import { processNoteImage } from './services/gemini';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'library' | 'camera' | 'studying'>('library');
  const [notes, setNotes] = useState<NoteEntry[]>([]);
  const [selectedNote, setSelectedNote] = useState<NoteEntry | null>(null);
  const [revealedFlashcards, setRevealedFlashcards] = useState<Set<number>>(new Set());
  const [processing, setProcessing] = useState<ProcessingState>({
    step: ProcessingStep.IDLE,
    progress: 0,
    message: ''
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchDoc, setShowArchDoc] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem('notesnap_notes');
    if (saved) {
      try {
        setNotes(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse notes", e);
      }
    }
  }, []);

  const saveNotes = (updated: NoteEntry[]) => {
    try {
      setNotes(updated);
      localStorage.setItem('notesnap_notes', JSON.stringify(updated));
    } catch (e) {
      if (e instanceof Error && e.name === 'QuotaExceededError') {
        alert("Local storage quota exceeded. Please delete some old lectures.");
      }
    }
  };

  const createThumbnail = (dataUrl: string, maxWidth = 320): Promise<string> => {
    return new Promise((resolve) => {
      if (dataUrl.startsWith('data:application/pdf')) {
        resolve('');
        return;
      }
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = maxWidth / img.width;
        canvas.width = maxWidth;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.6));
        } else resolve('');
      };
      img.onerror = () => resolve('');
      img.src = dataUrl;
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const mimeType = file.type;
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(mimeType)) {
      alert("Please upload an image or PDF.");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      const dataUrl = reader.result as string;
      const base64 = dataUrl.split(',')[1];
      startProcessing(dataUrl, base64, mimeType);
    };
    reader.readAsDataURL(file);
  };

  const startProcessing = async (dataUrl: string, base64: string, mimeType: string) => {
    setProcessing({ step: ProcessingStep.UPLOADING, progress: 15, message: 'Syncing Lecture...' });
    setActiveTab('camera');

    try {
      setProcessing({
        step: ProcessingStep.OCR,
        progress: 35,
        message: mimeType.includes('pdf') ? 'Scanning Document...' : 'Reading Handwriting...'
      });

      await new Promise(r => setTimeout(r, 400));
      setProcessing({ step: ProcessingStep.ANALYZING, progress: 60, message: 'Extracting Knowledge...' });

      const structuredData = await processNoteImage(base64, mimeType);

      setProcessing({ step: ProcessingStep.STRUCTURING, progress: 85, message: 'Applying Pedagogy...' });
      const thumbnail = await createThumbnail(dataUrl);

      const newNote: NoteEntry = {
        id: Date.now().toString(),
        timestamp: Date.now(),
        thumbnailUrl: thumbnail,
        title: structuredData.title || 'Untitled Lecture',
        ocrText: structuredData.ocrText || '',
        bullets: structuredData.bullets || [],
        definitions: structuredData.definitions || [],
        examHighlights: structuredData.examHighlights || [],
        revisionSheet: structuredData.revisionSheet || '',
        flashcards: structuredData.flashcards || [],
        tags: structuredData.tags || ['Lecture']
      };

      saveNotes([newNote, ...notes]);
      setProcessing({ step: ProcessingStep.COMPLETED, progress: 100, message: 'Ready to Study!' });

      setTimeout(() => {
        setProcessing({ step: ProcessingStep.IDLE, progress: 0, message: '' });
        setSelectedNote(newNote);
        setActiveTab('library');
      }, 800);

    } catch (err) {
      setProcessing({
        step: ProcessingStep.ERROR,
        progress: 0,
        message: 'Could not process lecture. Try a clearer file.'
      });
    }
  };

  const toggleFlashcard = (index: number) => {
    const newRevealed = new Set(revealedFlashcards);
    if (newRevealed.has(index)) newRevealed.delete(index);
    else newRevealed.add(index);
    setRevealedFlashcards(newRevealed);
  };

  const deleteNote = (id: string) => {
    if (confirm("Permanently delete this lecture?")) {
      saveNotes(notes.filter(n => n.id !== id));
      if (selectedNote?.id === id) setSelectedNote(null);
    }
  };

  const filteredNotes = notes.filter(n =>
    n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    n.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const MarkdownContent: React.FC<{ content: string }> = ({ content }) => {
    const htmlContent = marked.parse(content || '');
    return <div className="prose max-w-none prose-slate" dangerouslySetInnerHTML={{ __html: htmlContent }} />;
  };

  return (
    <div className="flex flex-col md:flex-row h-[100dvh] bg-[#f8fafc] text-slate-900 overflow-hidden">

      {/* Desktop Sidebar (Hidden on Mobile) */}
      <aside className="hidden md:flex flex-col w-64 lg:w-72 bg-white border-r border-slate-200 shrink-0 z-50">
        <div className="p-8 flex items-center gap-3">
          <div className="bg-indigo-600 w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-indigo-100 ring-4 ring-indigo-50">
            <Sparkles size={20} fill="currentColor" />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 leading-none">NoteSnap</h1>
        </div>

        <nav className="flex-1 px-4 space-y-2">
          <button
            onClick={() => { setActiveTab('library'); setSelectedNote(null); }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${activeTab === 'library' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:bg-slate-50'}`}
          >
            <History size={20} /> Library
          </button>
          <button
            onClick={() => setActiveTab('camera')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${activeTab === 'camera' ? 'bg-indigo-50 text-indigo-600' : 'text-slate-500 hover:bg-slate-50'}`}
          >
            <Camera size={20} /> New Scan
          </button>
          <div className="pt-4 border-t border-slate-100 mt-4 opacity-40">
            <p className="px-4 text-[10px] font-black uppercase tracking-widest mb-4">Mastery Tools</p>
            <button className="w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-slate-300 cursor-not-allowed">
              <Award size={20} /> Achievements
            </button>
            <button className="w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-slate-300 cursor-not-allowed">
              <Settings size={20} /> Settings
            </button>
          </div>
        </nav>

        <div className="p-6">
          <button
            onClick={() => setShowArchDoc(true)}
            className="w-full p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-between text-slate-400 hover:text-indigo-600 transition-all"
          >
            <span className="text-xs font-bold uppercase tracking-widest">Docs</span>
            <Info size={18} />
          </button>
        </div>
      </aside>

      {/* Main Layout Area */}
      <div className="flex-1 flex flex-col min-w-0 relative overflow-hidden">

        {/* Mobile Header (Hidden on Desktop) */}
        <header className="md:hidden flex justify-between items-center px-6 pt-10 pb-4 bg-white sticky top-0 z-40">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 w-8 h-8 rounded-xl flex items-center justify-center text-white">
              <Sparkles size={16} fill="currentColor" />
            </div>
            <h1 className="text-lg font-black text-slate-900 leading-none">NoteSnap</h1>
          </div>
          <button
            onClick={() => setShowArchDoc(true)}
            className="text-slate-400"
          >
            <Info size={22} />
          </button>
        </header>

        {/* Content View */}
        <main className="flex-1 overflow-y-auto w-full max-w-7xl mx-auto md:px-10 lg:px-16 pb-32 md:pb-10 md:pt-10">
          {activeTab === 'library' && (
            selectedNote ? (
              <div className="animate-in fade-in slide-in-from-right-4 duration-500 ease-out px-6 md:px-0">
                <button
                  onClick={() => { setSelectedNote(null); setRevealedFlashcards(new Set()); }}
                  className="group flex items-center gap-2 text-slate-400 font-bold text-xs uppercase tracking-widest mb-6 hover:text-indigo-600 transition-all"
                >
                  <ChevronLeft size={16} className="group-hover:-translate-x-1 transition-transform" /> Back to Library
                </button>

                <div className="mb-10 lg:flex lg:items-end lg:justify-between">
                  <div>
                    <div className="flex gap-2 mb-4 overflow-x-auto pb-2 no-scrollbar">
                      {selectedNote.tags.map(tag => (
                        <span key={tag} className="px-3 py-1 bg-white border border-indigo-100 text-indigo-600 rounded-lg text-[10px] font-bold uppercase tracking-wider shadow-sm whitespace-nowrap">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <h2 className="text-3xl md:text-4xl lg:text-5xl font-black text-slate-900 leading-tight mb-4">{selectedNote.title}</h2>
                    <div className="flex items-center gap-4 text-slate-400 font-medium text-xs">
                      <span className="flex items-center gap-1.5"><Clock size={14} /> {new Date(selectedNote.timestamp).toLocaleDateString()}</span>
                      <span className="w-1 h-1 rounded-full bg-slate-200" />
                      <span className="flex items-center gap-1.5 uppercase tracking-widest font-bold">Generated by Gemini AI</span>
                    </div>
                  </div>
                  <button
                    onClick={() => deleteNote(selectedNote.id)}
                    className="hidden lg:flex items-center gap-2 px-6 py-3 bg-rose-50 text-rose-500 font-bold text-xs uppercase tracking-widest rounded-xl hover:bg-rose-100 transition-colors"
                  >
                    <Trash2 size={16} /> Delete Note
                  </button>
                </div>

                {/* Responsive Grid Detail Layout */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">

                  {/* Left Column: Revision Sheet */}
                  <div className="lg:col-span-8 space-y-12">
                    <section className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-[2.5rem] p-6 md:p-8 border border-amber-200 shadow-sm relative overflow-hidden">
                      <div className="absolute top-0 right-0 p-6 opacity-10 hidden md:block">
                        <Award size={120} />
                      </div>
                      <div className="flex items-center gap-3 text-amber-700 font-extrabold mb-6">
                        <Award size={24} />
                        <span className="uppercase text-xs tracking-[0.2em]">Priority Exam Targets</span>
                      </div>
                      <ul className="space-y-4">
                        {selectedNote.examHighlights.map((h, i) => (
                          <li key={i} className="text-base text-amber-900 flex gap-4 leading-relaxed font-medium">
                            <CheckCircle2 size={20} className="shrink-0 mt-0.5 text-amber-500" />
                            {h}
                          </li>
                        ))}
                      </ul>
                    </section>

                    <section>
                      <h3 className="text-2xl font-black text-slate-900 mb-8 flex items-center gap-3">
                        <Zap className="text-indigo-500" size={24} fill="currentColor" />
                        Smart Revision Sheet
                      </h3>
                      <div className="bg-white p-8 md:p-12 rounded-[3rem] border border-slate-100 shadow-xl leading-relaxed">
                        <MarkdownContent content={selectedNote.revisionSheet} />
                      </div>
                    </section>

                    <section className="lg:hidden">
                      {/* Definitions moved here for mobile/tablet only */}
                      <h3 className="text-xl font-bold text-slate-900 mb-6">Core Glossary</h3>
                      <div className="space-y-3">
                        {selectedNote.definitions.map((d, i) => (
                          <div key={i} className="p-5 bg-slate-900 text-white rounded-3xl">
                            <span className="font-black text-indigo-400 block mb-2 text-xs uppercase tracking-widest">{d.term}</span>
                            <p className="text-sm text-slate-300 leading-relaxed">{d.definition}</p>
                          </div>
                        ))}
                      </div>
                    </section>
                  </div>

                  {/* Right Column: Flashcards & Glossary (Sticky on Desktop) */}
                  <div className="lg:col-span-4 space-y-12">
                    <div className="lg:sticky lg:top-10 space-y-10">
                      <section>
                        <h3 className="text-xl font-bold text-slate-900 mb-6">Flashcards</h3>
                        <div className="space-y-4">
                          {selectedNote.flashcards.map((f, i) => (
                            <button
                              key={i}
                              onClick={() => toggleFlashcard(i)}
                              className={`w-full p-6 text-left rounded-3xl transition-all duration-300 border-2 ${revealedFlashcards.has(i) ? 'bg-indigo-600 border-indigo-600 shadow-xl' : 'bg-white border-slate-100 shadow-sm hover:border-indigo-100'}`}
                            >
                              <div className="flex justify-between items-start mb-4">
                                <span className={`text-[10px] font-black uppercase tracking-widest ${revealedFlashcards.has(i) ? 'text-indigo-200' : 'text-slate-400'}`}>Recall {i + 1}</span>
                                <Eye size={14} className={revealedFlashcards.has(i) ? 'text-indigo-300' : 'text-slate-300'} />
                              </div>
                              <p className={`text-base font-bold mb-4 leading-tight ${revealedFlashcards.has(i) ? 'text-white' : 'text-slate-800'}`}>{f.question}</p>
                              {revealedFlashcards.has(i) && (
                                <div className="pt-4 border-t border-indigo-500/50">
                                  <p className="text-sm font-medium text-indigo-50 italic">{f.answer}</p>
                                </div>
                              )}
                            </button>
                          ))}
                        </div>
                      </section>

                      <section className="hidden lg:block">
                        <h3 className="text-xl font-bold text-slate-900 mb-6">Academic Glossary</h3>
                        <div className="space-y-3">
                          {selectedNote.definitions.map((d, i) => (
                            <div key={i} className="p-6 bg-slate-900 text-white rounded-3xl shadow-xl">
                              <span className="font-black text-indigo-400 block mb-2 text-xs uppercase tracking-widest">{d.term}</span>
                              <p className="text-sm text-slate-300 leading-relaxed">{d.definition}</p>
                            </div>
                          ))}
                        </div>
                      </section>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => deleteNote(selectedNote.id)}
                  className="lg:hidden w-full py-5 text-rose-500 font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-3 bg-rose-50 rounded-3xl mt-12 mb-8 hover:bg-rose-100 transition-colors"
                >
                  <Trash2 size={16} /> Purge Lecture
                </button>
              </div>
            ) : (
              <div className="animate-in fade-in duration-700 px-6 md:px-0">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
                  <div>
                    <h2 className="text-3xl font-black text-slate-900 tracking-tight">Library</h2>
                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-1">Your Knowledge Core</p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="relative group flex-1 md:w-64 lg:w-80">
                      <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors" size={18} />
                      <input
                        type="text"
                        placeholder="Search notes..."
                        className="w-full bg-white border border-slate-200 rounded-2xl py-3 pl-12 pr-4 focus:ring-4 ring-indigo-500/10 focus:border-indigo-500 outline-none text-sm transition-all shadow-sm"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                    <button className="p-3 bg-white border border-slate-200 rounded-xl text-slate-400 hover:text-indigo-600 transition-colors hidden md:block">
                      <LayoutGrid size={20} />
                    </button>
                  </div>
                </div>

                {filteredNotes.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-32 text-center">
                    <div className="w-24 h-24 bg-white rounded-[2.5rem] shadow-xl shadow-slate-200/50 flex items-center justify-center mb-8 text-indigo-500 ring-1 ring-slate-100">
                      <BookOpen size={40} />
                    </div>
                    <h3 className="text-2xl font-black text-slate-900 mb-3">No Lectures Yet</h3>
                    <p className="text-slate-500 text-sm leading-relaxed max-w-[260px] font-medium">
                      Start by uploading images or PDFs to generate your study material.
                    </p>
                    <button
                      onClick={() => setActiveTab('camera')}
                      className="mt-8 px-8 py-3 bg-indigo-600 text-white font-black text-xs uppercase tracking-widest rounded-xl shadow-lg shadow-indigo-100 active:scale-95 transition-all"
                    >
                      Scan First Lecture
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredNotes.map(note => (
                      <button
                        key={note.id}
                        onClick={() => setSelectedNote(note)}
                        className="group bg-white p-2 rounded-[2rem] border border-slate-100 shadow-sm hover:border-indigo-400 hover:shadow-xl transition-all active:scale-[0.98] flex flex-col h-full"
                      >
                        <div className="aspect-video w-full rounded-[1.5rem] bg-slate-50 overflow-hidden relative border border-slate-100">
                          {note.thumbnailUrl ? (
                            <img src={note.thumbnailUrl} alt="thumb" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                          ) : (
                            <div className="bg-rose-50 w-full h-full flex items-center justify-center">
                              <FileText className="text-rose-400" size={48} />
                            </div>
                          )}
                          <div className="absolute top-4 left-4">
                            <span className="px-3 py-1 bg-black/40 backdrop-blur-md text-white rounded-lg text-[10px] font-black uppercase tracking-widest border border-white/20 shadow-lg">
                              {note.tags[0]}
                            </span>
                          </div>
                        </div>
                        <div className="p-5 flex-1 flex flex-col">
                          <h4 className="font-bold text-slate-900 mb-4 text-xl leading-tight line-clamp-2">{note.title}</h4>
                          <div className="mt-auto pt-4 border-t border-slate-50 flex items-center justify-between">
                            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest flex items-center gap-1.5">
                              <Clock size={12} /> {new Date(note.timestamp).toLocaleDateString()}
                            </span>
                            <div className="text-indigo-600">
                              <ChevronLeft size={20} className="rotate-180" />
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          )}

          {activeTab === 'camera' && (
            <div className="flex flex-col items-center justify-center h-full min-h-[500px] text-center p-4">
              {processing.step !== ProcessingStep.IDLE && processing.step !== ProcessingStep.ERROR ? (
                <div className="w-full max-w-md space-y-10 animate-in zoom-in-95 duration-500 ease-out">
                  <div className="relative w-48 h-48 mx-auto">
                    <div className="absolute inset-0 bg-indigo-500/10 rounded-[4rem] animate-pulse" />
                    <div className="absolute inset-0 border-[3px] border-indigo-100 rounded-[4rem]" />
                    <div className="absolute inset-0 border-[3px] border-indigo-500 rounded-[4rem] border-t-transparent animate-spin duration-1000" />
                    <div className="absolute inset-8 bg-indigo-600 rounded-[3rem] flex items-center justify-center text-white shadow-2xl shadow-indigo-300">
                      <Sparkles size={48} className="animate-pulse" />
                    </div>
                  </div>

                  <div className="space-y-4 px-6">
                    <h3 className="text-2xl font-black text-slate-900 leading-tight loading-text">{processing.message}</h3>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                      <div
                        className="h-full bg-indigo-500 transition-all duration-1000 ease-in-out shadow-[0_0_12px_rgba(99,102,241,0.6)]"
                        style={{ width: `${processing.progress}%` }}
                      />
                    </div>
                    <p className="text-slate-400 text-sm font-bold uppercase tracking-widest italic">
                      {processing.step === ProcessingStep.OCR && "Running Neural Extraction..."}
                      {processing.step === ProcessingStep.ANALYZING && "Gemini is Reasoning..."}
                    </p>
                  </div>
                </div>
              ) : processing.step === ProcessingStep.ERROR ? (
                <div className="space-y-8 px-6 animate-in slide-in-from-bottom-4 duration-500 max-w-sm">
                  <div className="w-24 h-24 bg-rose-50 text-rose-500 rounded-[3rem] flex items-center justify-center mx-auto shadow-inner">
                    <Trash2 size={40} />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-slate-900 mb-2 leading-tight">Processing Error</h3>
                    <p className="text-slate-500 text-sm leading-relaxed">{processing.message}</p>
                  </div>
                  <button
                    onClick={() => setProcessing({ step: ProcessingStep.IDLE, progress: 0, message: '' })}
                    className="w-full py-5 bg-slate-900 text-white rounded-3xl font-black text-xs uppercase tracking-widest shadow-xl"
                  >
                    Back to Library
                  </button>
                </div>
              ) : (
                <div className="space-y-12 md:space-y-16 animate-in fade-in slide-in-from-bottom-8 duration-700 ease-out max-w-lg">
                  <div className="space-y-6 px-6">
                    <div className="w-24 h-24 md:w-32 md:h-32 bg-white border border-slate-100 rounded-[3rem] md:rounded-[4rem] flex items-center justify-center mx-auto text-indigo-600 shadow-2xl shadow-slate-200/50 ring-8 ring-indigo-50/50">
                      <Camera className="w-10 h-10 md:w-12 md:h-12" strokeWidth={2.5} />
                    </div>
                    <div>
                      <h3 className="text-2xl md:text-4xl font-black text-slate-900 mb-2 md:mb-4 tracking-tight">Sync New Knowledge</h3>
                      <p className="text-slate-500 text-base md:text-lg font-medium leading-relaxed">
                        Ready to compress your lectures? Just upload your files.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 w-full max-w-sm md:max-w-md mx-auto px-8">
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="group p-4 md:p-6 bg-indigo-600 text-white rounded-2xl md:rounded-3xl shadow-xl shadow-indigo-200 transition-all hover:scale-105 active:scale-95 flex flex-row md:flex-col items-center justify-center gap-3"
                    >
                      <Plus size={20} />
                      <span className="font-black text-[10px] uppercase tracking-[0.2em]">Upload Files</span>
                    </button>
                    <div className="p-4 md:p-6 bg-white border border-slate-100 rounded-2xl md:rounded-3xl shadow-sm flex flex-col items-center justify-center gap-2 text-slate-400 italic">
                      <p className="text-[9px] md:text-[10px] font-bold leading-relaxed">Supports Handwritten Images & PDF Textbook Slides</p>
                    </div>
                  </div>
                  <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept="image/*,application/pdf"
                    onChange={handleFileChange}
                  />
                </div>
              )}
            </div>
          )}
        </main>

        {/* Mobile Tab Bar (Hidden on Desktop) */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-2xl border-t border-slate-100 px-10 py-6 flex justify-between items-center z-40 shadow-[0_-10px_30px_rgba(0,0,0,0.02)]">
          <button
            onClick={() => { setActiveTab('library'); setSelectedNote(null); }}
            className={`flex flex-col items-center gap-1.5 transition-all ${activeTab === 'library' ? 'text-indigo-600' : 'text-slate-300'}`}
          >
            <History size={24} strokeWidth={activeTab === 'library' ? 3 : 2} />
            <span className="text-[9px] font-black uppercase tracking-widest">Library</span>
          </button>

          <button
            onClick={() => setActiveTab('camera')}
            className={`-translate-y-10 flex flex-col items-center justify-center w-20 h-20 rounded-[2.5rem] shadow-2xl transition-all active:scale-90 ${activeTab === 'camera' ? 'bg-indigo-600 text-white shadow-indigo-200' : 'bg-white text-indigo-600 border border-slate-100'}`}
          >
            <Plus size={36} strokeWidth={3} className={activeTab === 'camera' ? 'rotate-45' : ''} />
          </button>

          <button
            className="flex flex-col items-center gap-1.5 text-slate-200 cursor-not-allowed"
          >
            <Award size={24} />
            <span className="text-[9px] font-black uppercase tracking-widest">Studying</span>
          </button>
        </nav>
      </div>

      {/* Responsive Architecture Docs Modal */}
      {showArchDoc && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-md z-[100] flex items-center justify-center p-4 md:p-10">
          <div className="bg-white w-full max-w-2xl max-h-full overflow-y-auto rounded-[3rem] shadow-2xl animate-in zoom-in-95 duration-300">
            <div className="p-10">
              <div className="flex justify-between items-center mb-10">
                <h2 className="text-3xl font-black text-slate-900 tracking-tighter">Responsive Knowledge Core</h2>
                <button onClick={() => setShowArchDoc(false)} className="w-10 h-10 flex items-center justify-center rounded-xl bg-slate-50 text-slate-400 hover:text-rose-500 transition-colors">
                  <Plus size={24} className="rotate-45" />
                </button>
              </div>

              <div className="space-y-10 text-sm leading-relaxed text-slate-600">
                <section>
                  <h3 className="text-slate-900 font-black mb-4 flex items-center gap-3 uppercase tracking-widest text-xs">
                    <Layers size={18} className="text-indigo-600" /> Multi-Viewport Logic
                  </h3>
                  <p className="bg-slate-50 p-6 rounded-3xl border border-slate-100 font-medium leading-relaxed">
                    NoteSnap AI uses a <strong>mobile-first architecture</strong> that expands into a <strong>multi-pane dashboard</strong> on desktop. This allows students to focus on mobile during lectures and perform deep revision on tablet or laptop screens.
                  </p>
                </section>

                <section>
                  <h3 className="text-slate-900 font-black mb-4 uppercase tracking-widest text-xs text-emerald-600">Storage Optimization</h3>
                  <p className="leading-relaxed">
                    High-resolution raw images are processed in-memory and discarded. Only lightweight JSON and compressed thumbnails are stored, ensuring cross-device storage quota safety.
                  </p>
                </section>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-5 bg-indigo-50 rounded-2xl border border-indigo-100">
                    <p className="text-indigo-600 font-black text-[10px] uppercase mb-2">Mobile</p>
                    <p className="text-[11px] font-medium">Single-column list + Bottom Navigation</p>
                  </div>
                  <div className="p-5 bg-emerald-50 rounded-2xl border border-emerald-100">
                    <p className="text-emerald-600 font-black text-[10px] uppercase mb-2">Desktop</p>
                    <p className="text-[11px] font-medium">3-Column Grid + Persistent Sidebar</p>
                  </div>
                </div>

                <button
                  onClick={() => setShowArchDoc(false)}
                  className="w-full py-6 bg-slate-900 text-white font-black text-xs uppercase tracking-[0.2em] rounded-3xl shadow-2xl mt-8 transition-transform hover:scale-[1.02] active:scale-95"
                >
                  Resume Studying
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
