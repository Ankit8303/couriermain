import { Analytics } from '@vercel/analytics/react'
import { useEffect, useState } from 'react'
import BottomSheet from './components/layout/BottomSheet'
import HeaderBar from './components/layout/HeaderBar'
import SplashScreen from './components/layout/SplashScreen'
import CodeSnippetModal from './components/modals/CodeSnippetModal'
import CurlImportModal from './components/modals/CurlImportModal'
import EnvironmentModal from './components/modals/EnvironmentModal'
import SaveRequestModal from './components/modals/SaveRequestModal'
import RequestForm from './components/request/RequestForm'
import RequestTabs from './components/request/RequestTabs'
import ResponseViewer from './components/response/ResponseViewer'
import Sidebar from './components/sidebar/Sidebar'
import { useRelayWorkspace } from './hooks/useRelayWorkspace'

function App() {
  const [showSplash, setShowSplash] = useState(true)
  const [fadeOutSplash, setFadeOutSplash] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setFadeOutSplash(true), 1200)
    const removeSplash = setTimeout(() => setShowSplash(false), 1600)
    return () => {
      clearTimeout(timer)
      clearTimeout(removeSplash)
    }
  }, [])

  const {
    collections,
    environments,
    setEnvironments,
    activeEnvId,
    setActiveEnvId,
    globals,
    setGlobals,
    tabs,
    sidebarOpen,
    setSidebarOpen,
    history,
    showSheet,
    setShowSheet,
    envModalOpen,
    setEnvModalOpen,
    saveModalOpen,
    setSaveModalOpen,
    curlModalOpen,
    setCurlModalOpen,
    codeModalOpen,
    setCodeModalOpen,
    abortControllerRef,
    activeTab,
    resolvedActiveTabId,
    variables,
    envVarsMap,
    globalVarsMap,
    snippetProps,
    activeResponseState,
    activeIsLoading,
    updateTabById,
    handleSelectTab,
    handleNewTab,
    handleCloseTab,
    handleResetActiveTab,
    handleCancelRequest,
    handleRequestLoading,
    handleRequestResponse,
    handleHistoryAdded,
    handleClearHistory,
    handleToggleSidebar,
    handleApplyEnvUpdates,
    handleSave,
    handleSaveAs,
    handleConfirmSaveRequest,
    handleOpenSavedRequest,
    handleOpenHistoryEntry,
    handleCreateCollection,
    handleRenameCollection,
    handleDeleteCollection,
    handleCreateFolder,
    handleDeleteFolder,
    handleDeleteSavedRequest,
    handleDuplicateSavedRequest,
    handleRenameSavedRequest,
    handleExportCollections,
    handleImportCollections,
    handleImportCurl,
  } = useRelayWorkspace()

  if (showSplash) return <SplashScreen fadeOut={fadeOutSplash} />

  return (
    <div className="fade-in h-screen flex flex-col bg-white overflow-hidden">
      <HeaderBar
        sidebarOpen={sidebarOpen}
        onToggleSidebar={handleToggleSidebar}
        onReset={handleResetActiveTab}
        environments={environments}
        activeEnvId={activeEnvId}
        onSelectEnv={setActiveEnvId}
        onOpenEnvModal={() => setEnvModalOpen(true)}
        onOpenCurlImport={() => setCurlModalOpen(true)}
      />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        <Sidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          collections={collections}
          activeSavedRequestId={activeTab.savedRequestId}
          history={history}
          onOpenSavedRequest={handleOpenSavedRequest}
          onOpenHistoryEntry={handleOpenHistoryEntry}
          onClearHistory={handleClearHistory}
          onCreateCollection={handleCreateCollection}
          onRenameCollection={handleRenameCollection}
          onDeleteCollection={handleDeleteCollection}
          onCreateFolder={handleCreateFolder}
          onDeleteFolder={handleDeleteFolder}
          onDeleteSavedRequest={handleDeleteSavedRequest}
          onDuplicateSavedRequest={handleDuplicateSavedRequest}
          onRenameSavedRequest={handleRenameSavedRequest}
          onExportCollections={handleExportCollections}
          onImportCollections={handleImportCollections}
        />

        <div className="flex-1 flex flex-col sm:flex-row min-w-0 min-h-0 overflow-hidden">
          {/* Left Panel: Request Builder */}
          <div className="w-full sm:w-1/2 bg-white text-black flex flex-col min-w-0 min-h-0 border-b sm:border-b-0 sm:border-r border-gray-200">
            <RequestTabs
              tabs={tabs}
              activeTabId={resolvedActiveTabId}
              onSelectTab={handleSelectTab}
              onCloseTab={handleCloseTab}
              onNewTab={handleNewTab}
            />

            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              <RequestForm
                tab={activeTab}
                onChangeTab={(updater) => updateTabById(resolvedActiveTabId, updater)}
                variables={variables}
                envVarsMap={envVarsMap}
                globalVarsMap={globalVarsMap}
                isLoading={activeIsLoading}
                onLoading={handleRequestLoading}
                onCancel={() => handleCancelRequest(resolvedActiveTabId)}
                abortControllerRef={abortControllerRef}
                onResponse={handleRequestResponse}
                onSave={handleSave}
                onSaveAs={handleSaveAs}
                onOpenCodeModal={() => setCodeModalOpen(true)}
                onApplyEnvUpdates={handleApplyEnvUpdates}
                onHistoryAdded={handleHistoryAdded}
              />
            </div>
          </div>

          {/* Right Panel: Response Viewer (Desktop Only) */}
          <div className="hidden sm:flex flex-col w-1/2 min-w-0 min-h-0 bg-gray-900 text-white">
            <div className="py-3 px-4 border-b border-gray-800 flex justify-center items-center shrink-0">
              <div className="flex items-center gap-2">
                <svg
                  className="w-5 h-5 shrink-0"
                  viewBox="0 0 64 64"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect width="64" height="64" rx="14" fill="#ed1c24" />
                  <path
                    d="M35 12L17 35h13l-3 17 20-23H34l1-17z"
                    fill="#ffffff"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="text-sm font-semibold tracking-wide text-white">
                  Response
                </span>
              </div>
            </div>
            <div className="flex-1 p-5 overflow-y-auto">
              <ResponseViewer
                responseState={activeResponseState}
                isLoading={activeIsLoading}
                onCancel={() => handleCancelRequest(resolvedActiveTabId)}
              />
            </div>
          </div>

          {/* Bottom Sheet (Mobile Only) */}
          <BottomSheet open={showSheet} onClose={() => setShowSheet(false)}>
            <ResponseViewer
              responseState={activeResponseState}
              isLoading={activeIsLoading}
              onCancel={() => handleCancelRequest(resolvedActiveTabId)}
            />
          </BottomSheet>
        </div>
      </div>

      <EnvironmentModal
        open={envModalOpen}
        onClose={() => setEnvModalOpen(false)}
        environments={environments}
        activeEnvId={activeEnvId}
        globals={globals}
        onChangeEnvironments={setEnvironments}
        onSelectActiveEnv={setActiveEnvId}
        onChangeGlobals={setGlobals}
      />

      <SaveRequestModal
        open={saveModalOpen}
        onClose={() => setSaveModalOpen(false)}
        initialName={activeTab.name}
        collections={collections}
        initialCollectionId={activeTab.collectionId}
        initialFolderId={activeTab.folderId}
        onSave={handleConfirmSaveRequest}
      />

      <CurlImportModal
        open={curlModalOpen}
        onClose={() => setCurlModalOpen(false)}
        onImport={handleImportCurl}
      />

      <CodeSnippetModal
        open={codeModalOpen}
        onClose={() => setCodeModalOpen(false)}
        method={snippetProps.method}
        url={snippetProps.url}
        headers={snippetProps.headers}
        body={snippetProps.body}
      />

      <Analytics />
    </div>
  )
}

export default App
