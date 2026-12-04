import { useState, useCallback, useMemo, useEffect } from 'react';
import { useSurveyEngine } from './hooks/useSurveyEngine';
import { useQuestionForm } from './hooks/useQuestionForm';
import { Sidebar } from './components/layout/Sidebar';
import { MainContent } from './components/layout/MainContent';
import { Toolbar } from './components/layout/Toolbar';
import { QuestionEditor } from './components/editor/QuestionEditor';
import { LivePreview } from './components/preview/LivePreview';
import { saveProjectFile, saveDocxFile, openProjectFile, saveFragmentFile, openFragmentFile } from './lib/projectIO';
let nextBlockId = 1;

function generateBlockId(): string {
  const id = nextBlockId;
  nextBlockId++;
  return String.fromCharCode(64 + (id <= 26 ? id : ((id - 1) % 26) + 1));
}

function blockCharIndex(blockId: string): number {
  let index = 0;
  for (let i = 0; i < blockId.length; i++) {
    index = index * 26 + (blockId.charCodeAt(i) - 64);
  }
  return index;
}

export default function App() {
  const {
    title,
    setSurveyTitle,
    questions,
    errors,
    blocks,
    addQuestion,
    updateQuestion,
    deleteQuestion,
    deleteBlock,
    moveQuestion,
    exportDocx,
    saveProject,
    loadProject,
    updateBlockMeta,
    reorderBlock,
    exportSelection,
    exportBlock,
    importFragment,
  } = useSurveyEngine();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showLivePreview] = useState(true);
  const [currentFilePath, setCurrentFilePath] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.removeItem('qdesign-current-path');
    } catch {
      // ignore unavailable storage
    }
  }, []);

  const selectedQuestion = useMemo(
    () => questions.find(q => q.id === selectedId) ?? null,
    [questions, selectedId],
  );

  const form = useQuestionForm(selectedQuestion);

  const handleSelect = useCallback((id: string) => {
    if (form.hasChanges) {
      const confirm = window.confirm('Masz niezapisane zmiany. Odrzucić je?');
      if (!confirm) return;
    }
    setSelectedId(id);
  }, [form.hasChanges]);

  const handleAddBlock = useCallback(() => {
    const blockId = generateBlockId();
    const newId = addQuestion({
      blockId,
      text: '',
      type: 'open',
      required: false,
    });
    setSelectedId(newId);
  }, [addQuestion]);

  const handleAddQuestion = useCallback((blockId: string) => {
    const newId = addQuestion({
      blockId,
      text: '',
      type: 'open',
      required: false,
    });
    setSelectedId(newId);
  }, [addQuestion]);

  const handleDeleteQuestion = useCallback((id: string) => {
    if (selectedId === id) {
      setSelectedId(null);
    }
    deleteQuestion(id);
  }, [selectedId, deleteQuestion]);

  const handleDeleteBlock = useCallback((blockId: string) => {
    if (!window.confirm(`Usunąć blok ${blockId} i wszystkie jego pytania?`)) return;
    if (selectedQuestion?.blockId === blockId) {
      setSelectedId(null);
    }
    deleteBlock(blockId);
  }, [deleteBlock, selectedQuestion]);

  const handleSave = useCallback(() => {
    if (!selectedId) return;
    const { text, type, required, blockId, next, scaleConfig, options, statements, nonSubstantiveOption, optionRouting } = form.draft;
    if (!text.trim()) {
      alert('Treść pytania nie może być pusta.');
      return;
    }
    updateQuestion(selectedId, { text, type, required, blockId, next, scaleConfig, options, statements, nonSubstantiveOption, optionRouting });
  }, [selectedId, form.draft, updateQuestion]);

  const handleCancel = useCallback(() => {
    form.resetForm();
  }, [form]);

  const handleExportDocx = useCallback(async () => {
    try {
      const buffer = await exportDocx();
      const sanitized = title.trim() ? title.trim().replace(/[/\\?%*:|"<>]/g, '_') : undefined;
      await saveDocxFile(buffer, sanitized);
    } catch (err) {
      alert('Błąd eksportu: ' + (err instanceof Error ? err.message : String(err)));
    }
  }, [exportDocx, title]);

  const handleNewProject = useCallback(() => {
    const hasContent = questions.length > 0 || title.trim().length > 0;
    if (hasContent && !window.confirm('Utworzyć nowy projekt? Niezapisane dane zostaną utracone.')) return;
    loadProject({ version: 1, questions: [], blocks: {} });
    nextBlockId = 1;
    setSelectedId(null);
    setCurrentFilePath(null);
  }, [questions.length, title, loadProject]);

  const handleSaveProject = useCallback(async () => {
    try {
      const data = saveProject();
      if (currentFilePath) {
        await saveProjectFile(data, currentFilePath);
      } else {
        const sanitized = title.trim() ? title.trim().replace(/[/\\?%*:|"<>]/g, '_') : undefined;
        const path = await saveProjectFile(data, undefined, sanitized);
        if (path) setCurrentFilePath(path);
      }
    } catch (err) {
      alert('Błąd zapisu: ' + (err instanceof Error ? err.message : String(err)));
    }
  }, [saveProject, currentFilePath, title]);

  const handleSaveAsProject = useCallback(async () => {
    try {
      const data = saveProject();
      const sanitized = title.trim() ? title.trim().replace(/[/\\?%*:|"<>]/g, '_') : undefined;
      const path = await saveProjectFile(data, undefined, sanitized);
      if (path) setCurrentFilePath(path);
    } catch (err) {
      alert('Błąd zapisu: ' + (err instanceof Error ? err.message : String(err)));
    }
  }, [saveProject, title]);

  const handleOpenProject = useCallback(async () => {
    try {
      const result = await openProjectFile();
      if (!result) return;
      loadProject(result.data);
      const maxBlock = result.data.questions.reduce(
        (max: number, q: { blockId: string }) => Math.max(max, blockCharIndex(q.blockId)),
        0,
      );
      nextBlockId = maxBlock + 1;
      setCurrentFilePath(result.filePath);
      setSelectedId(null);
    } catch (err) {
      alert('Błąd odczytu: ' + (err instanceof Error ? err.message : String(err)));
    }
  }, [loadProject]);

  const handleExportQuestions = useCallback(async (ids: string[]) => {
    try {
      const data = exportSelection(ids);
      await saveFragmentFile(data);
    } catch (err) {
      alert('Błąd eksportu pytań: ' + (err instanceof Error ? err.message : String(err)));
    }
  }, [exportSelection]);

  const handleExportBlock = useCallback(async (blockId: string) => {
    try {
      const data = exportBlock(blockId);
      await saveFragmentFile(data);
    } catch (err) {
      alert('Błąd eksportu bloku: ' + (err instanceof Error ? err.message : String(err)));
    }
  }, [exportBlock]);

  const handleImport = useCallback(async () => {
    try {
      const data = await openFragmentFile();
      if (!data) return;
      importFragment(data, selectedQuestion?.blockId);
    } catch (err) {
      alert('Błąd importu: ' + (err instanceof Error ? err.message : String(err)));
    }
  }, [importFragment, selectedQuestion]);

  const handleMoveQuestion = useCallback((id: string, targetBlockId: string, targetIndex: number) => {
    moveQuestion(id, targetBlockId, targetIndex);
  }, [moveQuestion]);

  const handleReorderBlock = useCallback((sourceIndex: number, targetIndex: number) => {
    reorderBlock(sourceIndex, targetIndex);
  }, [reorderBlock]);

  return (
    <div className="h-screen flex flex-col">
      <Toolbar
        title={title}
        onTitleChange={setSurveyTitle}
        onExportDocx={handleExportDocx}
        onNewProject={handleNewProject}
        onSaveProject={handleSaveProject}
        onSaveAsProject={handleSaveAsProject}
        onOpenProject={handleOpenProject}
        questionCount={questions.length}
        errorCount={errors.length}
      />

      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          questions={questions}
          blocks={blocks}
          selectedId={selectedId}
          onSelect={handleSelect}
          onAddBlock={handleAddBlock}
          onAddQuestion={handleAddQuestion}
          onDeleteQuestion={handleDeleteQuestion}
          onDeleteBlock={handleDeleteBlock}
          onMoveQuestion={handleMoveQuestion}
          onUpdateBlockMeta={updateBlockMeta}
          onReorderBlock={handleReorderBlock}
          onExportQuestions={handleExportQuestions}
          onExportBlock={handleExportBlock}
          onImport={handleImport}
        />

        <MainContent>
          <div className="flex-1 flex min-h-0">
            <QuestionEditor
              question={selectedQuestion}
              draft={form.draft}
              fieldErrors={form.fieldErrors}
              allQuestions={questions}
              isValid={form.isValid}
              hasChanges={form.hasChanges}
              onUpdateField={form.updateField}
              onUpdateScaleConfig={form.updateScaleConfig}
              onSave={handleSave}
              onCancel={handleCancel}
            />

            {showLivePreview && (
              <>
                <div className="w-px bg-gray-200 shrink-0" />
                <LivePreview questions={questions} blocks={blocks} title={title} />
              </>
            )}
          </div>
        </MainContent>
      </div>
    </div>
  );
}
