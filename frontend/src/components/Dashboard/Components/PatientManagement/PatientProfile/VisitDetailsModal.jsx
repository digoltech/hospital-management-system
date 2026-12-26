/* eslint-disable react/prop-types */
import { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  FaCalendarDay,
  FaDownload,
  FaEye,
  FaFilePdf,
  FaInfoCircle,
  FaMoneyBillWave,
  FaNotesMedical,
  FaTimes,
  FaUserMd,
} from 'react-icons/fa';

import { Button } from '../../../../../components/UI/Button';
import { BASE_URL } from '../../../../../config';

const VisitDetailsModal = ({ visitId, onClose }) => {
  const [visitData, setVisitData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const fetchVisitDetails = async () => {
      setIsLoading(true);
      try {
        const response = await fetch(`${BASE_URL}/patients/getVisit/${visitId}`, {
          credentials: 'include',
        });
        if (response.ok) {
          const result = await response.json();
          if (result.success) {
            setVisitData(result.data);
          } else {
            throw new Error(result.message || 'Failed to fetch visit details');
          }
        } else {
          throw new Error('Failed to fetch visit details');
        }
      } catch (error) {
        toast.error(error.message || 'Error loading visit data');
      } finally {
        setIsLoading(false);
      }
    };

    fetchVisitDetails();
  }, [visitId]);

  const openPrescriptionAttachment = async (diagnosisId, mode) => {
    try {
      const suffix = mode === 'download' ? '?download=1' : '';
      const response = await fetch(
        `${BASE_URL}/patients/diagnoses/${diagnosisId}/prescription${suffix}`,
        { credentials: 'include' }
      );
      if (!response.ok) {
        throw new Error('Failed to load prescription PDF');
      }

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);

      if (mode === 'download') {
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = `prescription_${diagnosisId}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
        return;
      }

      const pdfWindow = window.open(blobUrl, '_blank', 'noopener,noreferrer');
      if (!pdfWindow) {
        window.URL.revokeObjectURL(blobUrl);
        toast.error('Please allow pop-ups to view the prescription PDF.');
        return;
      }
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
    } catch (error) {
      toast.error(error.message || 'Failed to open prescription PDF');
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visit-details-modal-title"
    >
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-7xl max-h-[95vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-primaryColor p-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <FaInfoCircle className="h-6 w-6 text-white" />
            <div>
              <h2
                id="visit-details-modal-title"
                className="text-xl font-semibold text-white sm:text-2xl"
              >
                Visit Details
              </h2>
              <p className="text-sm text-gray-200">View visit information</p>
            </div>
          </div>
          <Button
            variant="danger"
            title="Close"
            icon={<FaTimes className="h-5 w-5" />}
            onClick={onClose}
          />
        </div>

        {/* Main Content */}
        <div className="overflow-y-auto p-4 sm:p-6 flex-grow">
          {isLoading ? (
            <div className="py-8 text-center">
              <FaInfoCircle className="animate-spin h-8 w-8 text-primaryColor mx-auto mb-3" />
              <p className="text-gray-600 font-medium">Loading visit details...</p>
            </div>
          ) : visitData ? (
            <div className="space-y-6">
              {/* Visit Information */}
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <div className="flex items-center gap-2 mb-2">
                  <FaCalendarDay className="h-5 w-5 text-primaryColor" />
                  <h3 className="font-medium text-gray-800">Visit Information</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-1">
                      Visit Type
                    </label>
                    <p className="text-sm text-gray-700 bg-white px-3 py-2 rounded border">
                      {visitData.visitType}
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-800 mb-1">
                      Visit Date
                    </label>
                    <p className="text-sm text-gray-700 bg-white px-3 py-2 rounded border">
                      {new Date(visitData.visitDate).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>

              {/* Assigned Doctors */}
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <div className="flex items-center gap-2 mb-2">
                  <FaUserMd className="h-5 w-5 text-primaryColor" />
                  <h3 className="font-medium text-gray-800">Assigned Doctor(s)</h3>
                </div>
                {visitData.doctors && visitData.doctors.length > 0 ? (
                  <div className="space-y-2">
                    {visitData.doctors.map((doctor) => (
                      <div
                        key={doctor._id}
                        className="flex items-center gap-3 bg-white p-3 rounded border"
                      >
                        <div className="w-8 h-8 rounded-full bg-primaryColor flex items-center justify-center">
                          <FaUserMd className="h-4 w-4 text-white" />
                        </div>
                        <p className="font-medium text-gray-800">Dr. {doctor.doctorName}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-600">No doctors assigned</p>
                )}
              </div>

              {/* Diagnoses */}
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <div className="flex items-center gap-2 mb-2">
                  <FaNotesMedical className="h-5 w-5 text-primaryColor" />
                  <h3 className="font-medium text-gray-800">Diagnoses</h3>
                </div>
                {visitData.diagnoses && visitData.diagnoses.length > 0 ? (
                  <div className="space-y-4">
                    {visitData.diagnoses.map((diagnosis, index) => (
                      <div key={diagnosis._id} className="bg-white p-4 rounded border">
                        <h4 className="font-semibold text-gray-800 mb-2">Diagnosis {index + 1}</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-semibold text-gray-800 mb-1">
                              Symptoms
                            </label>
                            <p className="text-sm text-gray-700 bg-gray-50 px-3 py-2 rounded border">
                              {diagnosis.symptoms || 'N/A'}
                            </p>
                          </div>
                          <div>
                            <label className="block text-sm font-semibold text-gray-800 mb-1">
                              Diagnosis
                            </label>
                            <p className="text-sm text-gray-700 bg-gray-50 px-3 py-2 rounded border">
                              {diagnosis.diagnosis || 'N/A'}
                            </p>
                          </div>
                          <div>
                            <label className="block text-sm font-semibold text-gray-800 mb-1">
                              Prescription
                            </label>
                            <p className="text-sm text-gray-700 bg-gray-50 px-3 py-2 rounded border whitespace-pre-line">
                              {diagnosis.prescription || 'N/A'}
                            </p>
                            {diagnosis.prescriptionFile && (
                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700">
                                  <FaFilePdf className="h-3.5 w-3.5 text-red-500" />
                                  PDF Attached
                                </span>
                                <Button
                                  onClick={() => openPrescriptionAttachment(diagnosis._id, 'view')}
                                  title="View PDF"
                                  variant="outline"
                                  size="sm"
                                  icon={<FaEye className="h-3 w-3" />}
                                />
                                <Button
                                  onClick={() =>
                                    openPrescriptionAttachment(diagnosis._id, 'download')
                                  }
                                  title="Download"
                                  variant="success"
                                  size="sm"
                                  icon={<FaDownload className="h-3 w-3" />}
                                />
                              </div>
                            )}
                          </div>
                          <div>
                            <label className="block text-sm font-semibold text-gray-800 mb-1">
                              Notes
                            </label>
                            <p className="text-sm text-gray-700 bg-gray-50 px-3 py-2 rounded border">
                              {diagnosis.notes || 'N/A'}
                            </p>
                          </div>
                          <div>
                            <label className="block text-sm font-semibold text-gray-800 mb-1">
                              Diagnosed At
                            </label>
                            <p className="text-sm text-gray-700 bg-gray-50 px-3 py-2 rounded border">
                              {new Date(diagnosis.diagnosedAt).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-600">No diagnoses recorded</p>
                )}
              </div>

              {/* Payment Details */}
              {visitData.payment && (
                <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                  <div className="flex items-center gap-2 mb-2">
                    <FaMoneyBillWave className="h-5 w-5 text-primaryColor" />
                    <h3 className="font-medium text-gray-800">Payment Details</h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-800 mb-1">
                        Amount
                      </label>
                      <p className="text-sm text-gray-700 bg-white px-3 py-2 rounded border">
                        ₹{visitData.payment.amount}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-800 mb-1">
                        Payment Method
                      </label>
                      <p className="text-sm text-gray-700 bg-white px-3 py-2 rounded border">
                        {visitData.payment.method}
                      </p>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-gray-800 mb-1">
                        Paid At
                      </label>
                      <p className="text-sm text-gray-700 bg-white px-3 py-2 rounded border">
                        {new Date(visitData.payment.paidAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-center text-gray-600">No visit data available</p>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
          <Button
            title="Close"
            variant="outline"
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 border border-gray-200 text-gray-700 rounded-lg transition-shadow duration-200 hover:shadow-sm"
          />
        </div>
      </div>
    </div>
  );
};

export default VisitDetailsModal;
