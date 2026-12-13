import { useId, useState } from 'react'
import { isSiteId, siteListKey } from '@shared/site-id'
import { Button, ConfirmDialog, IconButton } from '../../components/ui'
import { useIpcQuery } from '../../hooks/useIpcQuery'
import { useIpcQueryError } from '../../hooks/useIpcQueryError'
import { AddSiteForm } from './AddSiteForm'
import { ImportPreviewPanel } from './ImportPreviewPanel'
import {
  confirmImportSites,
  createSiteFromDraft,
  deleteSiteConfig,
  exportSitesConfig,
  importSitesConfig,
  loadSiteById,
  loadSites as loadSiteConfigs,
  toggleSiteEnabled,
} from './settingsApi'
import type { NewSiteDraft } from './siteManagementTypes'
import type { SiteConfigReadRecord, SiteConfigRecord, SiteImportPreview } from '@shared/types/sites'

const EMPTY_SITE_DRAFT: NewSiteDraft = {
  id: '',
  name: '',
  domains: '',
  homeUrl: '',
  patterns: '',
}

export function SiteManagementPanel() {
  const reasonIdPrefix = useId()
  const query = useIpcQuery(loadSiteConfigs, [], { tables: ['sites'] })
  const sites = query.data ?? []
  useIpcQueryError(query.error, '站点列表读取')
  const [exportStatus, setExportStatus] = useState('')
  const [importPreview, setImportPreview] = useState<SiteImportPreview | null>(null)
  const [importOverwriteIds, setImportOverwriteIds] = useState<string[]>([])
  const [importStatus, setImportStatus] = useState('')

  const [showAddModal, setShowAddModal] = useState(false)
  const [newSiteDraft, setNewSiteDraft] = useState<NewSiteDraft>(EMPTY_SITE_DRAFT)
  const [newSiteError, setNewSiteError] = useState('')
  /** 待删除站点（ConfirmDialog 打开态，替代原生 confirm） */
  const [pendingDelete, setPendingDelete] = useState<SiteConfigReadRecord | null>(null)

  const loadSites = () => {
    void query.refetch()
  }

  const handleToggleSite = async (id: string | null, enabled: boolean) => {
    if (!isSiteId(id)) return
    await toggleSiteEnabled(id, enabled)
    loadSites()
  }

  const handleExport = async () => {
    setExportStatus('导出中...')
    try {
      const result = await exportSitesConfig()
      if (result.success === true) {
        setExportStatus(`已导出 ${result.data.count} 个站点`)
      } else {
        setExportStatus(result.error || '导出失败')
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e)
      setExportStatus(`错误: ${message}`)
    }
    setTimeout(() => setExportStatus(''), 3000)
  }

  const handleImport = async () => {
    setImportStatus('选择文件...')
    try {
      const result = await importSitesConfig()
      if (result.success !== true) {
        setImportStatus(result.error || '导入取消')
        setTimeout(() => setImportStatus(''), 3000)
        return
      }
      setImportPreview(result.data.preview)
      setImportOverwriteIds([])
      setImportStatus('')
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e)
      setImportStatus(`错误: ${message}`)
      setTimeout(() => setImportStatus(''), 3000)
    }
  }

  const resetAddSiteForm = () => {
    setNewSiteDraft(EMPTY_SITE_DRAFT)
    setNewSiteError('')
  }

  const handleConfirmImport = async () => {
    if (!importPreview) return
    const allSites: SiteConfigRecord[] = [
      ...importPreview.newSites,
      ...importPreview.conflicts.map((c) => c.incoming),
    ]
    try {
      const result = await confirmImportSites(allSites, importOverwriteIds)
      if (result.success === true) {
        setImportStatus(`导入完成: 新增 ${result.data.imported}，覆盖 ${result.data.overwritten}`)
        setImportPreview(null)
        setImportOverwriteIds([])
        loadSites()
      } else {
        setImportStatus(result.error || '导入失败')
      }
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e)
      setImportStatus(`错误: ${message}`)
    }
    setTimeout(() => setImportStatus(''), 3000)
  }

  const toggleOverwrite = (id: string) => {
    setImportOverwriteIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  const handleAddSite = async () => {
    setNewSiteError('')
    const id = newSiteDraft.id.trim().toLowerCase()
    const name = newSiteDraft.name.trim()
    const domainsStr = newSiteDraft.domains.trim()
    const homeUrlStr = newSiteDraft.homeUrl.trim()

    if (!id || !name || !domainsStr || !homeUrlStr) {
      setNewSiteError('请填写所有必填字段')
      return
    }

    // 只判原始串非空是不够的：`createSiteFromDraft` 按逗号切开后会 `.filter(Boolean)`,
    // 于是 `","` 这种输入在上面那关是真值、切完却是空数组。渠道那侧已经按下限 1 拒收，
    // 但拒收信息是 `Rejected IPC sender (payload)`——给用户看的话得在这里说清楚。
    if (domainsStr.split(',').every((domain) => !domain.trim())) {
      setNewSiteError('请填写至少一个有效域名')
      return
    }

    if (!/^[a-z0-9_-]+$/.test(id)) {
      setNewSiteError('站点 ID 只能包含小写字母、数字、下划线和连字符')
      return
    }

    try {
      const existing = await loadSiteById(id)
      if (existing) {
        setNewSiteError('站点 ID 已存在')
        return
      }

      await createSiteFromDraft(id, name, newSiteDraft)

      resetAddSiteForm()
      setShowAddModal(false)
      loadSites()
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e)
      setNewSiteError(`保存失败: ${message}`)
    }
  }

  return (
    <div className="settings-section">
      <h3 className="settings-section-title">站点管理</h3>
      <div className="site-actions-bar">
        <Button onClick={handleExport}>导出配置</Button>
        <Button onClick={handleImport}>导入配置</Button>
        <Button variant="primary" icon="plus" onClick={() => setShowAddModal(true)}>
          添加站点
        </Button>
      </div>
      {exportStatus && <div className="sync-status">{exportStatus}</div>}
      {importStatus && <div className="sync-status">{importStatus}</div>}
      {showAddModal && (
        <AddSiteForm
          draft={newSiteDraft}
          error={newSiteError}
          onChange={(patch) => setNewSiteDraft((draft) => ({ ...draft, ...patch }))}
          onSave={handleAddSite}
          onCancel={() => {
            setShowAddModal(false)
            resetAddSiteForm()
          }}
        />
      )}
      {importPreview && (
        <ImportPreviewPanel
          preview={importPreview}
          overwriteIds={importOverwriteIds}
          onToggleOverwrite={toggleOverwrite}
          onConfirm={handleConfirmImport}
          onCancel={() => {
            setImportPreview(null)
            setImportOverwriteIds([])
          }}
        />
      )}
      <div className="site-list">
        {sites.map((s, index) => {
          const actionable = isSiteId(s.id)
          const reasonId = `${reasonIdPrefix}-${index}`
          return (
            <div
              key={siteListKey(s.id, index)}
              className={s.enabled ? 'site-item' : 'site-item site-item-off'}
            >
              <div className="site-info">
                <span className="site-name">{s.name}</span>
                <span className="site-domains">{s.domains.join(', ')}</span>
                {!actionable && (
                  <span id={reasonId} className="site-action-reason">
                    站点 ID 缺失或无效，无法启用、禁用或删除。
                  </span>
                )}
              </div>
              <div className="site-actions">
                <Button
                  size="sm"
                  className={s.enabled ? 'site-toggle enabled' : 'site-toggle'}
                  title={s.enabled ? '点击禁用该站点' : '点击启用该站点'}
                  disabled={!actionable}
                  aria-describedby={actionable ? undefined : reasonId}
                  onClick={() => handleToggleSite(s.id, !s.enabled)}
                >
                  {s.enabled ? '已启用' : '已禁用'}
                </Button>
                {!s.isBuiltin && (
                  <IconButton
                    icon="trash"
                    danger
                    title="删除站点"
                    className="site-delete"
                    disabled={!actionable}
                    aria-describedby={actionable ? undefined : reasonId}
                    onClick={() => {
                      if (isSiteId(s.id)) setPendingDelete(s)
                    }}
                  />
                )}
              </div>
            </div>
          )
        })}
      </div>
      <ConfirmDialog
        open={pendingDelete !== null}
        title="删除站点"
        description={
          pendingDelete ? `确定删除站点「${pendingDelete.name}」？删除后需重新添加才能恢复。` : ''
        }
        danger
        confirmText="删除"
        onConfirm={() => {
          const target = pendingDelete
          setPendingDelete(null)
          if (target && isSiteId(target.id)) void deleteSiteConfig(target.id).then(loadSites)
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}
