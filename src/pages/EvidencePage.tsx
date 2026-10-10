import React, { useState, useEffect } from 'react';
import { PageHeader } from '../components/layout/PageHeader';
import { DataTable, Column } from '../components/common/DataTable';
import { StatusBadge } from '../components/common/StatusBadge';
import { SecondaryButton, PrimaryButton } from '../components/common/Buttons';
import { FilterBar, FilterSelect } from '../components/common/FilterBar';
import { SearchInput } from '../components/common/SearchInput';
import { EvidenceViewerDrawer } from '../components/evidence/EvidenceViewerDrawer';
import { api } from '../services/api';
import { Evidence } from '../types';
import { FileVideo, Film, Eye, Shield, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';

export const EvidencePage: React.FC = () => {
  const [evidenceList, setEvidenceList] = useState<Evidence[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedEvidence, setSelectedEvidence] = useState<Evidence | null>(null);

  const fetchEvidence = async () => {
    setIsLoading(true);
    try {
      const data = await api.getEvidence();
      setEvidenceList(data);
    } catch (e) {
      console.error('Failed to load evidence:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchEvidence();
  }, []);

  const filtered = evidenceList.filter(ev => {
    if (typeFilter !== 'all' && ev.mediaType !== typeFilter) return false;
    if (statusFilter !== 'all' && ev.processingStatus !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        ev.evidenceId.toLowerCase().includes(q) ||
        ev.incidentId.toLowerCase().includes(q) ||
        ev.cameraId.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const columns: Column<Evidence>[] = [
    {
      key: 'preview',
      header: 'Preview',
      width: '100px',
      render: ev => (
        <div className="w-16 h-10 rounded-control overflow-hidden bg-black border border-borderSubtle flex items-center justify-center relative">
          <img src={ev.thumbnailUrl || ev.mediaUrl} alt="Thumbnail" className="w-full h-full object-cover" />
          {ev.mediaType === 'video/mp4' && (
            <Film className="w-3.5 h-3.5 text-white/90 absolute inset-0 m-auto drop-shadow-md" />
          )}
        </div>
      ),
    },
    {
      key: 'evidenceId',
      header: 'Evidence Identifier',
      width: '140px',
      render: ev => (
        <div>
          <span className="font-mono text-xs font-bold text-brand-primary block">{ev.evidenceId}</span>
          <span className="text-[10px] text-slateText-muted">{ev.isSimulated ? 'Simulated Demo File' : 'Forensic Asset'}</span>
        </div>
      ),
    },
    {
      key: 'incidentId',
      header: 'Linked Incident',
      render: ev => (
        <Link
          to={`/incidents/${ev.incidentId}`}
          className="font-mono text-xs text-brand-primary hover:underline font-medium"
        >
          {ev.incidentId}
        </Link>
      ),
    },
    {
      key: 'cameraId',
      header: 'Camera Source',
      render: ev => <span className="font-mono text-xs text-slateText-main">{ev.cameraId}</span>,
    },
    {
      key: 'mediaType',
      header: 'Format & Specs',
      render: ev => (
        <div>
          <span className="text-xs text-slateText-main uppercase font-medium">{ev.mediaType.split('/')[1]}</span>
          <span className="text-[11px] text-slateText-muted block">{ev.resolution || '1080p'} • {ev.durationSeconds || 15}s</span>
        </div>
      ),
    },
    {
      key: 'processingStatus',
      header: 'Processing State',
      width: '120px',
      render: ev => (
        <span className="inline-flex items-center text-xs font-medium text-[#237A57] bg-[#DCFCE7] border border-[#BBF7D0] px-2 py-0.5 rounded-control">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          {ev.processingStatus}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Ingested',
      render: ev => (
        <span className="text-xs text-slateText-muted">
          {new Date(ev.createdAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      width: '90px',
      render: ev => (
        <SecondaryButton
          size="sm"
          icon={Eye}
          onClick={e => {
            e.stopPropagation();
            setSelectedEvidence(ev);
          }}
        >
          View
        </SecondaryButton>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Management', path: '/dashboard' }, { label: 'Evidence Library' }]}
        title="Evidence Library"
        description="Browse authorized optical video feeds, extracted telemetry frames, and forensic media assets."
      />

      {/* Filter Bar */}
      <FilterBar
        onReset={() => {
          setSearch('');
          setTypeFilter('all');
          setStatusFilter('all');
        }}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by evidence ID, incident, or camera..."
          className="w-72"
        />
        <FilterSelect
          label="Media Type"
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { label: 'All Media', value: 'all' },
            { label: 'Video (MP4)', value: 'video/mp4' },
            { label: 'Image (JPEG/PNG)', value: 'image/jpeg' },
          ]}
        />
        <FilterSelect
          label="Processing State"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { label: 'All States', value: 'all' },
            { label: 'Ready', value: 'ready' },
            { label: 'Processing', value: 'processing' },
          ]}
        />
      </FilterBar>

      {/* Table */}
      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={e => e.evidenceId}
        onRowClick={e => setSelectedEvidence(e)}
        isLoading={isLoading}
      />

      {/* Dedicated Evidence Viewer Drawer */}
      <EvidenceViewerDrawer
        evidence={selectedEvidence}
        isOpen={!!selectedEvidence}
        onClose={() => setSelectedEvidence(null)}
      />
    </div>
  );
};
