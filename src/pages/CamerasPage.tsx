import React, { useState } from 'react';
import { PageHeader } from '../components/layout/PageHeader';
import { DataTable, Column } from '../components/common/DataTable';
import { StatusBadge } from '../components/common/StatusBadge';
import { PrimaryButton, SecondaryButton } from '../components/common/Buttons';
import { FilterBar, FilterSelect } from '../components/common/FilterBar';
import { SearchInput } from '../components/common/SearchInput';
import { CameraDrawer } from '../components/cameras/CameraDrawer';
import { AddCameraModal } from '../components/cameras/AddCameraModal';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { Camera } from '../types';
import { Cctv, Plus, Radio, Power, Eye, Wrench } from 'lucide-react';

export const CamerasPage: React.FC = () => {
  const { cameras, incidents, refreshData } = useData();
  const { role } = useAuth();
  const { success, error } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedCamera, setSelectedCamera] = useState<Camera | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Filtered cameras
  const filteredCameras = cameras.filter(cam => {
    if (statusFilter !== 'all' && cam.status !== statusFilter) return false;
    if (typeFilter !== 'all' && cam.cameraType !== typeFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        cam.name.toLowerCase().includes(q) ||
        cam.cameraId.toLowerCase().includes(q) ||
        cam.locationLabel.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleUpdateStatus = async (cameraId: string, newStatus: Camera['status']) => {
    try {
      await api.updateCamera(cameraId, { status: newStatus });
      success('Sensor Status Updated', `Camera ${cameraId} marked as ${newStatus}.`);
      await refreshData();
      if (selectedCamera?.cameraId === cameraId) {
        setSelectedCamera(prev => prev ? { ...prev, status: newStatus } : null);
      }
    } catch (e) {
      error('Update Failed', String(e));
    }
  };

  const handleDeleteCamera = async (cameraId: string) => {
    if (!window.confirm(`Are you sure you want to de-register camera ${cameraId}?`)) return;
    try {
      await api.deleteCamera(cameraId);
      success('Camera Removed', `Camera ${cameraId} deleted from registry.`);
      setSelectedCamera(null);
      await refreshData();
    } catch (e) {
      error('Delete Failed', String(e));
    }
  };

  const handleAddCamera = async (newCam: Partial<Camera>) => {
    await api.createCamera(newCam);
    success('Sensor Registered', `Camera ${newCam.cameraId} successfully added to SafeGrid.`);
    await refreshData();
  };

  const columns: Column<Camera>[] = [
    {
      key: 'name',
      header: 'Camera Name',
      render: cam => (
        <div>
          <span className="font-semibold text-slateText-main block">{cam.name}</span>
          <span className="text-[11px] text-slateText-muted">{cam.locationLabel}</span>
        </div>
      ),
    },
    {
      key: 'cameraId',
      header: 'Sensor ID',
      width: '120px',
      render: cam => <span className="font-mono text-xs text-brand-primary font-medium">{cam.cameraId}</span>,
    },
    {
      key: 'cameraType',
      header: 'Protocol / Type',
      width: '130px',
      render: cam => <span className="capitalize text-xs text-slateText-main">{cam.cameraType}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      width: '120px',
      render: cam => <StatusBadge status={cam.status} size="sm" />,
    },
    {
      key: 'lastActivity',
      header: 'Last Telemetry',
      width: '140px',
      render: cam => <span className="text-[11px] text-slateText-muted">{cam.lastActivity}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      width: '100px',
      render: cam => (
        <SecondaryButton
          size="sm"
          icon={Eye}
          onClick={e => {
            e.stopPropagation();
            setSelectedCamera(cam);
          }}
        >
          Inspect
        </SecondaryButton>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[{ label: 'Monitoring', path: '/dashboard' }, { label: 'Camera Monitoring' }]}
        title="Camera Monitoring"
        description="Manage registered optical camera locations and monitor operational telemetry status."
        action={
          <PrimaryButton icon={Plus} onClick={() => setIsAddModalOpen(true)}>
            Add Camera
          </PrimaryButton>
        }
      />

      {/* Top Metric Counter Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-borderSubtle rounded-card p-3 shadow-subtle">
          <span className="text-[11px] font-medium text-slateText-muted uppercase">Total Cameras</span>
          <p className="text-xl font-bold text-slateText-main mt-0.5">{cameras.length}</p>
        </div>
        <div className="bg-white border border-borderSubtle rounded-card p-3 shadow-subtle">
          <span className="text-[11px] font-medium text-slateText-muted uppercase">Online Fleet</span>
          <p className="text-xl font-bold text-[#237A57] mt-0.5">
            {cameras.filter(c => c.status === 'online').length}
          </p>
        </div>
        <div className="bg-white border border-borderSubtle rounded-card p-3 shadow-subtle">
          <span className="text-[11px] font-medium text-slateText-muted uppercase">Maintenance / Degraded</span>
          <p className="text-xl font-bold text-[#B7791F] mt-0.5">
            {cameras.filter(c => c.status === 'maintenance' || c.status === 'degraded').length}
          </p>
        </div>
        <div className="bg-white border border-borderSubtle rounded-card p-3 shadow-subtle">
          <span className="text-[11px] font-medium text-slateText-muted uppercase">Offline</span>
          <p className="text-xl font-bold text-[#B42318] mt-0.5">
            {cameras.filter(c => c.status === 'offline').length}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <FilterBar
        onReset={() => {
          setSearch('');
          setStatusFilter('all');
          setTypeFilter('all');
        }}
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search by camera name, ID, or zone..."
          className="w-72"
        />
        <FilterSelect
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { label: 'All Statuses', value: 'all' },
            { label: 'Online', value: 'online' },
            { label: 'Maintenance', value: 'maintenance' },
            { label: 'Offline', value: 'offline' },
            { label: 'Degraded', value: 'degraded' },
          ]}
        />
        <FilterSelect
          label="Type"
          value={typeFilter}
          onChange={setTypeFilter}
          options={[
            { label: 'All Types', value: 'all' },
            { label: 'PTZ', value: 'ptz' },
            { label: 'Surveillance', value: 'surveillance' },
            { label: 'Traffic', value: 'traffic' },
            { label: 'Dome', value: 'dome' },
            { label: 'Perimeter', value: 'perimeter' },
          ]}
        />
      </FilterBar>

      {/* Camera Table */}
      <DataTable
        columns={columns}
        data={filteredCameras}
        keyExtractor={c => c.cameraId}
        onRowClick={c => setSelectedCamera(c)}
      />

      {/* Camera Detail Drawer */}
      <CameraDrawer
        camera={selectedCamera}
        isOpen={!!selectedCamera}
        onClose={() => setSelectedCamera(null)}
        incidents={incidents}
        onUpdateStatus={handleUpdateStatus}
        onDelete={handleDeleteCamera}
        userRole={role}
      />

      {/* Add Camera Modal */}
      <AddCameraModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddCamera={handleAddCamera}
      />
    </div>
  );
};
