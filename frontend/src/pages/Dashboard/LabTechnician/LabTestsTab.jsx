import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { FaDownload, FaEye, FaFlask, FaPrint, FaSearch, FaSyncAlt, FaUpload } from 'react-icons/fa';

import Loading from '../../../components/Loader/Loading';
import { BASE_URL } from '../../../config';

const MAX_PDF_BYTES = 5 * 1024 * 1024;
const STATUS_FILTERS = ['All', 'Pending', 'Completed'];

const formatDisplayDate = (value) => {
  if (!value) return 'N/A';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return 'N/A';
  return parsed.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

const parseResponsePayload = async (response) => {
  const text = await response.text();
  try {
    return { text, payload: text ? JSON.parse(text) : {} };
  } catch {
    return { text, payload: {} };
  }
};

const fetchLabTests = async ({ page, status, search }) => {
  const params = new URLSearchParams({
    page: String(page),
    limit: '10',
    ...(status !== 'All' && { status }),
    ...(search && { search }),
  });

  const response = await fetch(`${BASE_URL}/patients/lab-tests?${params.toString()}`, {
    credentials: 'include',
  });
  const { text, payload } = await parseResponsePayload(response);
  if (!response.ok) {
    throw new Error(payload.message || text || `Failed to load lab tests (${response.status})`);
  }
  return payload.data;
};

const uploadLabReportFile = async (testId, file) => {
  const response = await fetch(`${BASE_URL}/patients/lab-tests/${testId}/report`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/pdf' },
    body: file,
  });
  const { text, payload } = await parseResponsePayload(response);
  if (!response.ok) {
    throw new Error(payload.message || text || `Failed to upload PDF (${response.status})`);
  }
  return payload.data;
};

const openReportFile = async (item, mode = 'view') => {
  const query = mode === 'download' ? '?download=1' : '';
  const response = await fetch(`${BASE_URL}/patients/lab-tests/${item._id}/report${query}`, {
    credentials: 'include',
  });
  if (!response.ok) {
    const { text, payload } = await parseResponsePayload(response);
    throw new Error(payload.message || text || `Failed to fetch report (${response.status})`);
  }

  const blob = await response.blob();
  // eslint-disable-next-line no-undef
  const blobUrl = URL.createObjectURL(blob);

  if (mode === 'download') {
    const safeName = (item.testName || 'lab_report')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = `${safeName || 'lab_report'}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } else {
    const opened = window.open(blobUrl, '_blank');
    if (!opened) {
      // eslint-disable-next-line no-undef
      URL.revokeObjectURL(blobUrl);
      throw new Error(
        mode === 'print'
          ? 'Please allow pop-ups to print the PDF report.'
          : 'Please allow pop-ups to view the PDF report.'
      );
    }
    if (mode === 'print') {
      opened.addEventListener('load', () => {
        opened.focus();
        opened.print();
      });
    }
  }

  setTimeout(() => {
    // eslint-disable-next-line no-undef
    URL.revokeObjectURL(blobUrl);
  }, 60 * 1000);
};

const StatusBadge = ({ status }) => {
  const completed = status === 'Completed';
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
        completed ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
      }`}
    >
      {status}
    </span>
  );
};

const LabTestRow = ({ item, uploadingId, onPickUpload, onView, onDownload, onPrint }) => {
  const isUploading = uploadingId === item._id;
  const hasReport = Boolean(item.reportFile);

  return (
    <tr className="hover:bg-gray-50 transition-colors">
      <td className="px-5 py-4">
        <p className="text-sm font-semibold text-gray-900">{item.patientName}</p>
        <p className="text-xs text-gray-500">{item.patientPhone}</p>
      </td>
      <td className="px-5 py-4 text-sm text-gray-700">
        Dr. {item.doctorName || 'Attending Physician'}
      </td>
      <td className="px-5 py-4 text-sm font-medium text-gray-900">{item.testName}</td>
      <td className="px-5 py-4 whitespace-nowrap">
        <StatusBadge status={item.status} />
      </td>
      <td className="px-5 py-4 text-sm text-gray-600 whitespace-nowrap">
        {formatDisplayDate(item.uploadedAt || item.diagnosedAt)}
      </td>
      <td className="px-5 py-4 whitespace-nowrap">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isUploading}
            onClick={() => onPickUpload(item._id)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <FaUpload className="h-3 w-3" />
            {isUploading ? 'Uploading...' : hasReport ? 'Replace PDF' : 'Upload PDF'}
          </button>
          {hasReport && (
            <>
              <button
                type="button"
                onClick={() => onView(item)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100"
              >
                <FaEye className="h-3.5 w-3.5" />
                View
              </button>
              <button
                type="button"
                onClick={() => onDownload(item)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <FaDownload className="h-3.5 w-3.5" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => onPrint(item)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
              >
                <FaPrint className="h-3.5 w-3.5" />
                Print
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
};

const LabTestsTab = () => {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
    hasPrev: false,
    hasNext: false,
  });
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [uploadingId, setUploadingId] = useState(null);
  const fileInputRef = useRef(null);
  const pendingTestIdRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadLabTests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchLabTests({ page, status: statusFilter, search: appliedSearch });
      setItems(data?.items || []);
      setPagination(
        data?.pagination || {
          page: 1,
          totalPages: 1,
          total: 0,
          hasPrev: false,
          hasNext: false,
        }
      );
    } catch (err) {
      const message = err.message || 'Failed to load lab tests';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, appliedSearch]);

  useEffect(() => {
    loadLabTests();
  }, [loadLabTests]);

  const handlePickUpload = (testId) => {
    pendingTestIdRef.current = testId;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileSelected = async (event) => {
    const file = event.target.files?.[0];
    const testId = pendingTestIdRef.current;
    pendingTestIdRef.current = null;
    if (!file || !testId) return;

    if (file.type !== 'application/pdf') {
      toast.error('Please select a valid PDF file');
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      toast.error('PDF file must be 5 MB or smaller');
      return;
    }

    setUploadingId(testId);
    try {
      await uploadLabReportFile(testId, file);
      toast.success('Lab report PDF uploaded successfully');
      await loadLabTests();
    } catch (err) {
      toast.error(err.message || 'Failed to upload lab report');
    } finally {
      setUploadingId(null);
    }
  };

  const handleView = async (item) => {
    try {
      await openReportFile(item, 'view');
    } catch (err) {
      toast.error(err.message || 'Failed to open PDF report');
    }
  };

  const handleDownload = async (item) => {
    try {
      await openReportFile(item, 'download');
      toast.success('Lab report PDF downloaded');
    } catch (err) {
      toast.error(err.message || 'Failed to download PDF report');
    }
  };

  const handlePrint = async (item) => {
    try {
      await openReportFile(item, 'print');
    } catch (err) {
      toast.error(err.message || 'Failed to print PDF report');
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-4 sm:p-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={handleFileSelected}
      />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Lab Reports</h1>
          <p className="text-sm text-gray-500">
            Upload, view, and download patient lab test reports as PDF ({pagination.total} total)
          </p>
        </div>
        <button
          type="button"
          onClick={loadLabTests}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
        >
          <FaSyncAlt className={loading ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />
          Refresh
        </button>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="relative flex-1 min-w-[220px]">
          <label htmlFor="lab-test-search" className="sr-only">
            Search lab tests
          </label>
          <FaSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            id="lab-test-search"
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by patient name, phone, doctor, or test name..."
            className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm text-gray-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1">
          {STATUS_FILTERS.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => {
                setStatusFilter(status);
                setPage(1);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                statusFilter === status
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex h-56 items-center justify-center">
            <Loading />
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <FaFlask className="mb-3 h-10 w-10 text-gray-300" />
            <p className="text-base font-medium text-gray-700">No lab tests found</p>
            <p className="mt-1 text-sm text-gray-500">
              Try a different filter or check back after a doctor orders a lab test.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-600">
                <tr>
                  <th className="px-5 py-3">Patient</th>
                  <th className="px-5 py-3">Doctor</th>
                  <th className="px-5 py-3">Test Name</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.map((item) => (
                  <LabTestRow
                    key={item._id}
                    item={item}
                    uploadingId={uploadingId}
                    onPickUpload={handlePickUpload}
                    onView={handleView}
                    onDownload={handleDownload}
                    onPrint={handlePrint}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && items.length > 0 && (
          <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-5 py-3 text-sm text-gray-600">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!pagination.hasPrev}
                onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={!pagination.hasNext}
                onClick={() => setPage((prev) => prev + 1)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default LabTestsTab;
