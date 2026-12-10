import { useCallback, type ReactNode } from 'react'
import { View } from 'react-native'
import { RefreshCw } from 'lucide-react-native'
import type { WorkspaceGitScope, WorkspaceGitTurnSummary } from '@dsh-remote/protocol'
import type { DiffReviewComment } from '../lib/unified-diff'
import { strings as t } from '../locales/i18n'
import { BlurHeaderFrame, IconButton, TopBar } from '../ui/components'
import { triggerLightHaptic } from '../ui/haptics'
import { useReduceMotion } from '../ui/use-reduce-motion'
import { ChangesDiffViewer } from './workspace-changes/changes-diff-viewer'
import { useContentTransition } from './workspace-changes/changes-drawer-shell'
import { ChangesDrawers } from './workspace-changes/changes-drawers'
import { ChangesFileList } from './workspace-changes/changes-file-list'
import { ChangesFloatingBars } from './workspace-changes/changes-floating-bars'
import { EMPTY_COMMENTS, fileBasename, type ChangesViewMode } from './workspace-changes/model'
import { styles } from './workspace-changes/styles'
import { useChangesReviewState } from './workspace-changes/use-changes-review-state'
import { useWorkspaceGitData } from './workspace-changes/use-workspace-git-data'

export interface WorkspaceChangesPanelProps {
  sessionId: string
  initialTurnId?: string
  turnsSupported?: boolean
  onClose: () => void
  onRegisterBackHandler?: (handler: (() => boolean) | undefined) => void
  onQuoteToComposer?: (reference: string) => void
  onInsertToComposer?: (prompt: string) => void
  reviewComments?: readonly DiffReviewComment[]
  onAddReviewComment?: (draft: Omit<DiffReviewComment, 'id' | 'createdAt'>) => void
  onUpdateReviewComment?: (id: string, body: string) => void
  onDeleteReviewComment?: (id: string) => void
  onClearReviewComments?: () => void
  onSubmitReviewComments?: (prompt: string) => Promise<boolean> | boolean | void
  headerAccessory?: ReactNode
}

export function WorkspaceChangesPanel({
  sessionId,
  initialTurnId,
  turnsSupported = false,
  onClose,
  onRegisterBackHandler,
  onQuoteToComposer,
  onInsertToComposer,
  reviewComments = EMPTY_COMMENTS,
  onAddReviewComment,
  onUpdateReviewComment,
  onDeleteReviewComment,
  onClearReviewComments,
  onSubmitReviewComments,
  headerAccessory,
}: WorkspaceChangesPanelProps) {
  const reduceMotion = useReduceMotion()
  const git = useWorkspaceGitData({ sessionId, initialTurnId, turnsSupported })
  const review = useChangesReviewState({
    sessionId,
    turnsSupported,
    initialTurnId,
    effectiveMode: git.effectiveMode,
    activeTurn: git.activeTurn,
    effectiveTurnId: git.effectiveTurnId,
    selectedFile: git.selectedFile,
    allHunks: git.allHunks,
    isSelectedDeleted: git.isSelectedDeleted,
    reviewComments,
    onClose,
    onRegisterBackHandler,
    onQuoteToComposer,
    onInsertToComposer,
    onAddReviewComment,
    onUpdateReviewComment,
    onSubmitReviewComments,
    onClearSelectedFile: git.clearSelectedFile,
  })

  const viewKey = `${git.effectiveMode}:${git.effectiveTurnId ?? ''}:${git.scope}:${git.selectedFile?.path ?? ''}`
  const { contentFade, contentShift } = useContentTransition(viewKey, reduceMotion)

  const handleModeChange = useCallback((nextMode: ChangesViewMode) => {
    if (!git.selectMode(nextMode)) return
    triggerLightHaptic()
    review.clearSelection()
    review.setTurnDrawerOpen(false)
  }, [git, review])

  const handleTurnSelect = useCallback((turn: WorkspaceGitTurnSummary) => {
    triggerLightHaptic()
    review.setTurnDrawerOpen(false)
    review.clearSelection()
    git.selectTurn(turn)
  }, [git, review])

  const handleScopeChange = useCallback((nextScope: WorkspaceGitScope) => {
    if (!git.selectScope(nextScope)) return
    triggerLightHaptic()
    review.clearSelection()
  }, [git, review])

  const handleQuoteSelection = useCallback((reference: string) => {
    onQuoteToComposer?.(reference)
    review.clearSelection()
  }, [onQuoteToComposer, review])

  const handleCopyPath = useCallback((filePath: string) => {
    void review.handleCopyPath(filePath)
  }, [review])

  const handleSubmitReview = useCallback(() => {
    void review.handleSubmitReview()
  }, [review])

  const handleCloseDraftDrawer = useCallback(() => {
    review.setDraftDrawerOpen(false)
  }, [review])

  const handleOpenDraftDrawer = useCallback(() => {
    review.setDraftDrawerOpen(true)
  }, [review])

  const handleCloseTurnDrawer = useCallback(() => {
    review.setTurnDrawerOpen(false)
  }, [review])

  const canSelectLines = onQuoteToComposer !== undefined || onAddReviewComment !== undefined

  return (
    <View style={styles.container}>
      <BlurHeaderFrame
        inset
        header={
          <View>
            <TopBar
              title={git.selectedFile ? fileBasename(git.selectedFile.path) : t.tools.changes}
              subtitle={git.selectedFile === undefined ? git.branchLabel : undefined}
              centered
              titleLines={1}
              onBack={review.handleBack}
              action={
                <IconButton
                  label={t.tools.refresh}
                  icon={RefreshCw}
                  onPress={git.refresh}
                  disabled={git.refreshBusy}
                />
              }
            />
            {headerAccessory}
          </View>
        }
      >
        {git.selectedFile === undefined ? (
          <ChangesFileList
            turnsSupported={turnsSupported}
            effectiveMode={git.effectiveMode}
            scope={git.scope}
            status={git.status}
            turnsResult={git.turnsResult}
            activeTurn={git.activeTurn}
            effectiveTurnId={git.effectiveTurnId}
            turnDrawerOpen={review.turnDrawerOpen}
            reduceMotion={reduceMotion}
            listLoading={git.listLoading}
            listError={git.listError}
            listIsGitRepo={git.listIsGitRepo}
            listFiles={git.listFiles}
            summaryTotalFiles={git.summaryTotalFiles}
            summaryAdditions={git.summaryAdditions}
            summaryDeletions={git.summaryDeletions}
            summaryTruncated={git.summaryTruncated}
            fileCommentCounts={review.fileCommentCounts}
            hasBottomBar={review.hasBottomBar}
            contentFade={contentFade}
            contentShift={contentShift}
            onModeChange={handleModeChange}
            onOpenTurnDrawer={review.openTurnDrawer}
            onScopeChange={handleScopeChange}
            onSelectFile={git.selectFile}
            onRetry={git.retryList}
          />
        ) : (
          <ChangesDiffViewer
            turnsSupported={turnsSupported}
            effectiveMode={git.effectiveMode}
            turnsResult={git.turnsResult}
            activeTurn={git.activeTurn}
            turnDrawerOpen={review.turnDrawerOpen}
            reduceMotion={reduceMotion}
            selectedFile={git.selectedFile}
            diffResult={git.diffResult}
            diffLoading={git.diffLoading}
            diffError={git.diffError}
            allHunks={git.allHunks}
            isDiffBinary={git.isDiffBinary}
            isSelectedDeleted={git.isSelectedDeleted}
            diffAdditions={git.diffAdditions}
            diffDeletions={git.diffDeletions}
            wrap={review.wrap}
            copiedPath={review.copiedPath}
            selection={review.selection}
            hunkCommentsMap={review.hunkCommentsMap}
            hasBottomBar={review.hasBottomBar}
            contentFade={contentFade}
            contentShift={contentShift}
            canSelectLines={canSelectLines}
            onModeChange={handleModeChange}
            onOpenTurnDrawer={review.openTurnDrawer}
            onCopyPath={handleCopyPath}
            onToggleWrap={review.toggleWrap}
            onQuoteToComposer={onQuoteToComposer}
            onToggleLine={review.handleToggleLine}
            onEditComment={review.openEditCommentDrawer}
            onRetryDiff={git.retryDiff}
          />
        )}
      </BlurHeaderFrame>

      <ChangesFloatingBars
        showSelectionBar={review.showSelectionBar}
        showDraftBar={review.showDraftBar}
        reduceMotion={reduceMotion}
        selectedAnchorLabel={review.selectedAnchorLabel}
        selectedReference={review.selectedReference}
        reviewCommentsCount={reviewComments.length}
        stagedFileCount={review.stagedFileCount}
        submittingReview={review.submittingReview}
        canQuoteToComposer={onQuoteToComposer !== undefined}
        canAddReviewComment={onAddReviewComment !== undefined}
        canSubmitReviewComments={onSubmitReviewComments !== undefined}
        onClearSelection={review.clearSelection}
        onQuoteSelection={handleQuoteSelection}
        onOpenCreateComment={review.openCreateCommentDrawer}
        onOpenDraftDrawer={handleOpenDraftDrawer}
        onSubmitReview={handleSubmitReview}
      />

      <ChangesDrawers
        reduceMotion={reduceMotion}
        commentDrawer={review.commentDrawer}
        draftDrawerOpen={review.draftDrawerOpen}
        turnDrawerOpen={review.turnDrawerOpen}
        reviewComments={reviewComments}
        submittingReview={review.submittingReview}
        turnsResult={git.turnsResult}
        orderedTurns={git.orderedTurns}
        effectiveTurnId={git.effectiveTurnId}
        canInsertDraftToComposer={onInsertToComposer !== undefined || onQuoteToComposer !== undefined}
        canSubmitReviewComments={onSubmitReviewComments !== undefined}
        onCloseCommentDrawer={review.closeCommentDrawer}
        onChangeCommentBody={review.updateCommentDrawerBody}
        onSaveComment={review.handleSaveComment}
        onDeleteReviewComment={onDeleteReviewComment}
        onCloseDraftDrawer={handleCloseDraftDrawer}
        onClearReviewComments={onClearReviewComments}
        onEditComment={review.openEditCommentDrawer}
        onInsertDraftToComposer={review.handleInsertDraftToComposer}
        onSubmitReview={handleSubmitReview}
        onCloseTurnDrawer={handleCloseTurnDrawer}
        onSelectTurn={handleTurnSelect}
      />
    </View>
  )
}
