import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../components/layout/PageHeader';
import { DataTable, Column } from '../components/common/DataTable';
import { StatusBadge } from '../components/common/StatusBadge';
import { SecondaryButton, PrimaryButton } from '../components/common/Buttons';
import { FilterBar, FilterSelect } from '../components/common/FilterBar';
import { SearchInput } from '../components/common/SearchInput';
import { useData } from '../context/DataContext';
import { Incident } from '../types';
import { AlertTriangle, Clock, CheckCircle2, XCircle, ArrowRight, Play, ShieldAlert } from 'lucide-react';

export const IncidentsPage: React.FC = () => {
  const { incidents, runDemoSimulation, isSimulating } = useData();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');

  // Summary counts
  const awaitingReviewCount = incidents.filter(i => i.verificationStatus === 'pending_review').length;
  const verifiedCount = incidents.filter(i => i.verificationStatus === 'verified').length;
  const dismissedCount = incidents.filter(i => i.verificationStatus === 'dismissed').length;
  const escalatedCount = incidents.filter(i => i.responseStatus === 'escalated' || i.responseStatus === 'simulated_dispatched').length;

  // Filtered incidents
  const filteredIncidents = incidents.filter(inc => {
    if (statusFilter !== 'all' && inc.verificationStatus !== statusFilter) return false;
    if (categoryFilter !== 'all' && inc.eventType !== categoryFilter) return false;
    if (priorityFilter !== 'all' && inc.reviewPriority !== priorityFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        inc.incidentId.toLowerCase().includes(q) ||
        (inc.cameraName && inc.cameraName.toLowerCase().includes(q)) ||
        (inc.locationLabel && inc.locationLabel.toLowerCase().includes(q)) ||
        inc.eventType.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const columns: Column<Incident>[] = [
    {
      key: 'incidentId',
      header: 'Incident ID',
      width: '130px',
      render: inc => (
        <div>
          <span className="font-mono text-xs font-bold text-brand-primary block">{inc.incidentId}</span>
          {inc.isSimulated && (
            <span className="text-[10px] text-amber-600 font-medium">Demo Record</span>
          )}
        </div>
      ),
    },
    {
      key: 'eventType',
      header: 'Event Category',
      render: inc => (
        <div>
          <span className="font-semibold text-slateText-main capitalize block text-xs">
            {inc.eventType.replace('_', ' ')}
          </span>
          <span className="text-[11px] text-slateText-muted">Source: {inc.detectionSource}</span>
        </div>
      ),
    },
    {
      key: 'camera',
      header: 'Camera / Zone',
      render: inc => (
        <div>
          <span className="font-medium text-slateText-main block text-xs">{inc.cameraName || inc.cameraId}</span>
          <span className="text-[11px] text-slateText-muted">{inc.locationLabel || 'Civic District'}</span>
        </div>
      ),
    },
    {
      key: 'eventTimestamp',
      header: 'Timestamp',
      width: '150px',
      render: inc => (
        <span className="text-xs text-slateText-muted">
          {new Date(inc.eventTimestamp).toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>
      ),
    },
    {
      key: 'reviewPriority',
      header: 'Priority',
      width: '100px',
      render: inc => <StatusBadge status={inc.reviewPriority} size="sm" />,
    },
    {
      key: 'verificationStatus',
      header: 'Review State',
      width: '130px',
      render: inc => <StatusBadge status={inc.verificationStatus} size="sm" />,
    },
    {
      key: 'responseStatus',
      header: 'Response',
      width: '140px',
      render: inc => <StatusBadge status={inc.responseStatus} size="sm" />,
    },
    {
      key: 'actions',
      header: 'Action',
      align: 'right',
      width: '90px',
      render: inc => (
        <SecondaryButton
          size="sm"
          onClick={e => {
            e.stopPropagation();
            navigate(`/incidents/${inc.incidentId}`);
          }}
        >
          Review
        </SecondaryButton>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Monitoring', path: '/dashboard' }, { label: 'Incident Center' }]}
        title="Incident Center"
        description="Review, verify, and coordinate response for potential public safety events."
        action={
          <PrimaryButton
            icon={Play}
            onClick={() => runDemoSimulation()}
            isLoading={isSimulating}
            className="bg-brand-secondary hover:bg-brand-secondary-hover"
          >
            Simulate Safety Event
          </PrimaryButton>
        }
      />

      {/* Summary Stat Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div
          onClick={() => setStatusFilter('pending_review')}
          className="bg-white border border-borderSubtle rounded-card p-3 shadow-subtle cursor-pointer hover:border-[#B7791F] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slateText-muted uppercase">Awaiting Review</span>
            <Clock className="w-4 h-4 text-[#B7791F]" />
          </div>
          <p className="text-xl font-bold text-[#B7791F] mt-1">{awaitingReviewCount}</p>
        </div>

        <div
          onClick={() => setStatusFilter('verified')}
          className="bg-white border border-borderSubtle rounded-card p-3 shadow-subtle cursor-pointer hover:border-[#237A57] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slateText-muted uppercase">Verified</span>
            <CheckCircle2 className="w-4 h-4 text-[#237A57]" />
          </div>
          <p className="text-xl font-bold text-[#237A57] mt-1">{verifiedCount}</p>
        </div>

        <div
          onClick={() => setStatusFilter('dismissed')}
          className="bg-white border border-borderSubtle rounded-card p-3 shadow-subtle cursor-pointer hover:border-slate-400 transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slateText-muted uppercase">Dismissed</span>
            <XCircle className="w-4 h-4 text-[#64748B]" />
          </div>
          <p className="text-xl font-bold text-[#64748B] mt-1">{dismissedCount}</p>
        </div>

        <div
          className="bg-white border border-borderSubtle rounded-card p-3 shadow-subtle cursor-pointer hover:border-[#B42318] transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slateText-muted uppercase">Escalated / Actioned</span>
            <ShieldAlert className="w-4 h-4 text-[#B42318]" />
          </div>
          <p className="text-xl font-bold text-[#B42318] mt-1">{escalatedCount}</p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <FilterBar
        onReset={() => {
          setSearch('');
          setStatusFilter('all');
          setCategoryFilter('all');
          setPriorityFilter('all');
        }}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by ID, camera, or category..."
          className="w-72"
        />
        <FilterSelect
          label="Review Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { label: 'All Statuses', value: 'all' },
            { label: 'Pending Review', value: 'pending_review' },
            { label: 'Verified', value: 'verified' },
            { label: 'Dismissed', value: 'dismissed' },
            { label: 'Review Needed', value: 'further_review_needed' },
          ]}
        />
        <FilterSelect
          label="Category"
          value={categoryFilter}
          onChange={setCategoryFilter}
          options={[
            { label: 'All Categories', value: 'all' },
            { label: 'Crowd Density', value: 'crowd_density' },
            { label: 'Perimeter Breach', value: 'perimeter_breach' },
            { label: 'Unattended Object', value: 'unattended_object' },
            { label: 'Motion Anomaly', value: 'motion_anomaly' },
          ]}
        />
        <FilterSelect
          label="Priority"
          value={priorityFilter}
          onChange={setPriorityFilter}
          options={[
            { label: 'All Priorities', value: 'all' },
            { label: 'High', value: 'high' },
            { label: 'Medium', value: 'medium' },
            { label: 'Low', value: 'low' },
          ]}
        />
      </FilterBar>

      {/* Incident Data Table */}
      <DataTable
        columns={columns}
        data={filteredIncidents}
        keyExtractor={i => i.incidentId}
        onRowClick={i => navigate(`/incidents/${i.incidentId}`)}
      />
    </div>
  );
};
