import React, { useState } from 'react';
import { Camera, CameraType, CameraStatus } from '../../types';
import { PrimaryButton, SecondaryButton } from '../common/Buttons';
import { X, Cctv } from 'lucide-react';

interface AddCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCamera: (camera: Partial<Camera>) => Promise<void>;
}

export const AddCameraModal: React.FC<AddCameraModalProps> = ({
  isOpen,
  onClose,
  onAddCamera,
}) => {
  const [cameraId, setCameraId] = useState(`CAM-${Math.floor(100 + Math.random() * 900)}`);
  const [name, setName] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [latitude, setLatitude] = useState(37.7812);
  const [longitude, setLongitude] = useState(-122.4125);
  const [cameraType, setCameraType] = useState<CameraType>('surveillance');
  const [status, setStatus] = useState<CameraStatus>('online');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !locationLabel.trim()) {
      setError('Please provide both Camera Name and Location Label.');
      return;
    }

    setIsLoading(true);
    setError('');
    try {
      await onAddCamera({
        cameraId,
        name: name.trim(),
        locationLabel: locationLabel.trim(),
        latitude,
        longitude,
        cameraType,
        status,
        isSimulated: true,
      });
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-modal border border-borderSubtle max-w-md w-full shadow-dropdown overflow-hidden">
        <div className="p-4 border-b border-borderSubtle flex items-center justify-between bg-[#F8FAFC]">
          <div className="flex items-center space-x-2">
            <Cctv className="w-4 h-4 text-brand-primary" />
            <h3 className="text-sm font-semibold text-slateText-main">Register Optical Sensor</h3>
          </div>
          <button onClick={onClose} className="text-slateText-muted hover:text-slateText-main p-1 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          {error && <p className="text-xs text-[#B42318] bg-[#FEE2E2] p-2 rounded-control">{error}</p>}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slateText-muted uppercase">Sensor ID</label>
              <input
                type="text"
                value={cameraId}
                onChange={e => setCameraId(e.target.value)}
                required
                className="mt-1 w-full text-xs p-2 border border-borderSubtle rounded-control bg-white text-slateText-main focus:ring-1 focus:ring-brand-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slateText-muted uppercase">Sensor Type</label>
              <select
                value={cameraType}
                onChange={e => setCameraType(e.target.value as CameraType)}
                className="mt-1 w-full text-xs p-2 border border-borderSubtle rounded-control bg-white text-slateText-main focus:ring-1 focus:ring-brand-primary"
              >
                <option value="surveillance">Surveillance (Fixed)</option>
                <option value="ptz">PTZ (Pan-Tilt-Zoom)</option>
                <option value="traffic">Traffic Flow</option>
                <option value="dome">Dome</option>
                <option value="perimeter">Perimeter Tripwire</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slateText-muted uppercase">Camera Name</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Civic Center Plaza East Gateway"
              required
              className="mt-1 w-full text-xs p-2 border border-borderSubtle rounded-control bg-white text-slateText-main focus:ring-1 focus:ring-brand-primary"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slateText-muted uppercase">Location Description</label>
            <input
              type="text"
              value={locationLabel}
              onChange={e => setLocationLabel(e.target.value)}
              placeholder="e.g. Sector 4 Corridor, Post 12"
              required
              className="mt-1 w-full text-xs p-2 border border-borderSubtle rounded-control bg-white text-slateText-main focus:ring-1 focus:ring-brand-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slateText-muted uppercase">Latitude</label>
              <input
                type="number"
                step="0.0001"
                value={latitude}
                onChange={e => setLatitude(parseFloat(e.target.value))}
                required
                className="mt-1 w-full text-xs p-2 border border-borderSubtle rounded-control bg-white text-slateText-main focus:ring-1 focus:ring-brand-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slateText-muted uppercase">Longitude</label>
              <input
                type="number"
                step="0.0001"
                value={longitude}
                onChange={e => setLongitude(parseFloat(e.target.value))}
                required
                className="mt-1 w-full text-xs p-2 border border-borderSubtle rounded-control bg-white text-slateText-main focus:ring-1 focus:ring-brand-primary"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end space-x-2 border-t border-borderSubtle">
            <SecondaryButton type="button" onClick={onClose} disabled={isLoading}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" isLoading={isLoading}>
              Register Sensor
            </PrimaryButton>
          </div>
        </form>
      </div>
    </div>
  );
};
