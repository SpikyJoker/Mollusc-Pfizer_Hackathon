import React, { useState, useEffect } from 'react';
import { Typography } from '@/components/ui/typography';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { 
  LucideSearch, 
  LucidePlus, 
  LucideEdit, 
  LucideTrash, 
  LucideCheck, 
  LucideX,
  LucideAlertTriangle,
  LucideEye,
  LucideFileText,
  LucideDownload,
  LucideRefreshCw
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { logAdminChange } from '../utils/adminLogger';
import { Modal } from '@/components/ui/modal';
import { AdminContentProps } from '../types/AdminContent';
import { ChangeType } from '@/types/admin-change';
import { Document, DocumentType, DocumentStatus } from '@/types/document';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Badge } from '@/components/ui/badge';

const AdminDocuments: React.FC<AdminContentProps> = () => {
  const { user: currentUser } = useAuth();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [filteredDocuments, setFilteredDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [changeSuccess, setChangeSuccess] = useState<string | null>(null);
  const [changeError, setChangeError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [refreshing, setRefreshing] = useState(false);
  
  // Form data for create/edit
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    document_type: DocumentType.Legal,
    version: '1.0',
    status: DocumentStatus.Active,
    expiry_date: ''
  });

  // Fetch documents data
  const fetchDocuments = async () => {
    try {
      setLoading(true);
      // Get documents from the API
      const response = await axios.get('http://localhost:8000/documents/');
      setDocuments(response.data);
      setFilteredDocuments(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching documents:', error);
      setChangeError('Failed to load document data');
      setLoading(false);
    }
  };

  // Handle refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchDocuments();
    setRefreshing(false);
  };
  
  useEffect(() => {
    fetchDocuments();
  }, []);
  
  // Filter documents based on search term and filters
  useEffect(() => {
    let filtered = [...documents];
    
    // Apply type filter
    if (typeFilter !== 'all') {
      filtered = filtered.filter(doc => doc.document_type === typeFilter);
    }
    
    // Apply status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(doc => doc.status === statusFilter);
    }
    
    // Apply search term filter
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(document => {
        return (
          document.title.toLowerCase().includes(searchLower) ||
          document.document_type.toLowerCase().includes(searchLower) ||
          document.status.toLowerCase().includes(searchLower) ||
          document.version.toLowerCase().includes(searchLower) ||
          (document.content && !isPdf(document.content) && 
           document.content.toLowerCase().includes(searchLower))
        );
      });
    }
    
    setFilteredDocuments(filtered);
  }, [documents, searchTerm, typeFilter, statusFilter]);

  // Open modals
  const openViewModal = (document: Document) => {
    setSelectedDocument(document);
    setIsViewModalOpen(true);
  };
  
  const openEditModal = (document: Document) => {
    setSelectedDocument(document);
    
    // Set expiry date format for input field (YYYY-MM-DD)
    let formattedExpiryDate = '';
    if (document.expiry_date) {
      const date = new Date(document.expiry_date);
      formattedExpiryDate = date.toISOString().split('T')[0];
    }
    
    setFormData({
      title: document.title,
      content: document.content,
      document_type: document.document_type,
      version: document.version,
      status: document.status,
      expiry_date: formattedExpiryDate
    });
    setIsEditModalOpen(true);
  };
  
  const openDeleteModal = (document: Document) => {
    setSelectedDocument(document);
    setIsDeleteModalOpen(true);
  };
  
  const openCreateModal = () => {
    setFormData({
      title: '',
      content: '',
      document_type: DocumentType.Legal,
      version: '1.0',
      status: DocumentStatus.Active,
      expiry_date: ''
    });
    setIsCreateModalOpen(true);
  };
  
  // Close modals
  const closeViewModal = () => {
    setIsViewModalOpen(false);
    setSelectedDocument(null);
  };
  
  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setSelectedDocument(null);
  };
  
  const closeDeleteModal = () => {
    setIsDeleteModalOpen(false);
    setSelectedDocument(null);
  };
  
  const closeCreateModal = () => {
    setIsCreateModalOpen(false);
  };
  
  // Handle form input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
  };
  
  // CRUD operations
  const createDocument = async () => {
    if (!currentUser) return;
    
    try {
      const newDocument = {
        title: formData.title,
        content: formData.content,
        document_type: formData.document_type,
        version: formData.version,
        status: formData.status,
        expiry_date: formData.expiry_date || null,
        created_by: currentUser.user_id
      };
      
      // Make API call to create document
      const response = await axios.post('http://localhost:8000/documents/', newDocument);
      
      // Update state with the new document
      const createdDocument = response.data;
      setDocuments(prevDocuments => [...prevDocuments, createdDocument]);
      
      // Log admin change
      await logAdminChange({
        change_id: undefined,
        admin_id: currentUser.user_id,
        change_type: ChangeType.Create,
        table_affected: 'Documents',
        record_id: createdDocument.document_id.toString(),
        new_value: JSON.stringify(createdDocument),
        old_value: undefined
      });
      
      setChangeSuccess('Document created successfully');
      closeCreateModal();
      setTimeout(() => setChangeSuccess(null), 3000);
      
      // Refresh to ensure we have the latest data
      fetchDocuments();
      
    } catch (error) {
      console.error('Error creating document:', error);
      setChangeError('Failed to create document');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  const updateDocument = async () => {
    if (!selectedDocument || !currentUser) return;
    
    try {
      const updatedDocument = {
        title: formData.title,
        content: formData.content,
        document_type: formData.document_type,
        version: formData.version,
        status: formData.status,
        expiry_date: formData.expiry_date || undefined,
        last_modified_by: currentUser.user_id
      };
      
      // Store the old document for logging
      const oldDocument = selectedDocument;
      
      // Make API call to update document
      await axios.put(`http://localhost:8000/documents/${selectedDocument.document_id}`, updatedDocument);
      
      // Update state directly
      const updatedDocuments = documents.map(document => 
        document.document_id === selectedDocument.document_id
          ? { 
              ...document, 
              ...updatedDocument, 
              last_modified_at: new Date().toISOString() 
            }
          : document
      );
      
      setDocuments(updatedDocuments);
      
      // Log admin change
      await logAdminChange({
        change_id: undefined,
        admin_id: currentUser.user_id,
        change_type: ChangeType.Update,
        table_affected: 'Documents',
        record_id: selectedDocument.document_id.toString(),
        new_value: JSON.stringify(updatedDocument),
        old_value: JSON.stringify(oldDocument)
      });
      
      setChangeSuccess('Document updated successfully');
      closeEditModal();
      setTimeout(() => setChangeSuccess(null), 3000);
      
      // Refresh to ensure we have the latest data
      fetchDocuments();
      
    } catch (error) {
      console.error('Error updating document:', error);
      setChangeError('Failed to update document');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  const deleteDocument = async () => {
    if (!selectedDocument || !currentUser) return;
    
    try {
      // Make API call to delete document
      await axios.delete(`http://localhost:8000/documents/${selectedDocument.document_id}`);
      
      // Update state directly
      setDocuments(documents.filter(document => document.document_id !== selectedDocument.document_id));
      
      // Log admin change
      await logAdminChange({
        change_id: undefined,
        admin_id: currentUser.user_id,
        change_type: ChangeType.Delete,
        table_affected: 'Documents',
        record_id: selectedDocument.document_id.toString(),
        new_value: undefined,
        old_value: JSON.stringify(selectedDocument)
      });
      
      setChangeSuccess('Document deleted successfully');
      closeDeleteModal();
      setTimeout(() => setChangeSuccess(null), 3000);
      
      // Refresh to ensure we have the latest data
      fetchDocuments();
      
    } catch (error) {
      console.error('Error deleting document:', error);
      setChangeError('Failed to delete document');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Helper functions
  const formatDate = (dateString: string): string => {
    if (!dateString) return '-';
    try {
      return new Date(dateString).toLocaleDateString();
    } catch (error) {
      return 'Invalid date';
    }
  };
  
  const getDocumentTypeBadge = (type: DocumentType): React.ReactNode => {
    const typeColors: Record<DocumentType, string> = {
      [DocumentType.Legal]: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
      [DocumentType.Compliance]: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
      [DocumentType.Report]: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
      [DocumentType.Invoice]: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
      [DocumentType.Receipt]: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300',
      [DocumentType.Article]: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
    };
    
    return (
      <Badge className={`${typeColors[type]}`}>
        {type}
      </Badge>
    );
  };
  
  const getDocumentStatusBadge = (status: DocumentStatus): React.ReactNode => {
    const statusColors: Record<DocumentStatus, string> = {
      [DocumentStatus.Active]: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
      [DocumentStatus.Archived]: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300'
    };
    
    return (
      <Badge className={`${statusColors[status]}`}>
        {status}
      </Badge>
    );
  };
  
  // Check if document is a PDF or text
  const isPdf = (content: string): boolean => {
    if (!content) return false;
    return content.endsWith('.pdf') || content.startsWith('/src/assets/documents/');
  };
  
  // Truncate content for display in table
  const truncateContent = (content: string, maxLength = 100): string => {
    if (!content) return '';
    if (isPdf(content)) return 'PDF Document';
    if (content.length <= maxLength) return content;
    return content.substring(0, maxLength) + '...';
  };
  
  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        <span className="ml-2">Loading documents data...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 min-w-0 w-full p-2 sm:p-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Typography variant="h2">Legal Documents Management</Typography>
        <Button variant="default" onClick={openCreateModal}>
          <LucidePlus className="mr-2 h-4 w-4" /> 
          Create Document
        </Button>
      </div>
      
      {/* Search and filters */}
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
        <div className="relative flex-grow">
          <LucideSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            type="search"
            placeholder="Search documents by title, type, or content..."
            className="pl-10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="flex gap-2">
          <select
            className="h-10 rounded-md border border-input px-3 text-sm"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All Types</option>
            {Object.values(DocumentType).map((type) => (
              <option key={type} value={type}>{type}</option>
            ))}
          </select>
          
          <select
            className="h-10 rounded-md border border-input px-3 text-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            {Object.values(DocumentStatus).map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
          
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button 
                  variant="outline" 
                  size="icon"
                  onClick={handleRefresh}
                  disabled={refreshing}
                >
                  <LucideRefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Refresh data</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>
      
      {/* Success/error messages */}
      {changeSuccess && (
        <div className="bg-green-50 border-l-4 border-green-500 p-4 dark:bg-green-950 dark:border-green-500">
          <div className="flex">
            <div className="flex-shrink-0">
              <LucideCheck className="h-5 w-5 text-green-600" />
            </div>
            <div className="ml-3">
              <p className="text-sm text-green-700 dark:text-green-400">{changeSuccess}</p>
            </div>
          </div>
        </div>
      )}
      
      {changeError && (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 dark:bg-red-950 dark:border-red-500">
          <div className="flex">
            <div className="flex-shrink-0">
              <LucideX className="h-5 w-5 text-red-600" />
            </div>
            <div className="ml-3">
              <p className="text-sm text-red-700 dark:text-red-400">{changeError}</p>
            </div>
          </div>
        </div>
      )}
      
      {/* Documents table */}
      <Card>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">ID</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="hidden md:table-cell">Version</TableHead>
                <TableHead className="hidden sm:table-cell">Content</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Created</TableHead>
                <TableHead className="hidden lg:table-cell">Expires</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredDocuments.length > 0 ? (
                filteredDocuments.map((document) => (
                  <TableRow key={document.document_id}>
                    <TableCell>{document.document_id}</TableCell>
                    <TableCell className="font-medium">{document.title}</TableCell>
                    <TableCell>{getDocumentTypeBadge(document.document_type)}</TableCell>
                    <TableCell className="hidden md:table-cell">{document.version}</TableCell>
                    <TableCell className="hidden sm:table-cell">{truncateContent(document.content)}</TableCell>
                    <TableCell>{getDocumentStatusBadge(document.status)}</TableCell>
                    <TableCell className="hidden md:table-cell">{formatDate(document.created_at)}</TableCell>
                    <TableCell className="hidden lg:table-cell">{document.expiry_date ? formatDate(document.expiry_date) : '-'}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openViewModal(document)}
                          title="View Document"
                        >
                          <LucideEye className="h-4 w-4" />
                          <span className="sr-only">View</span>
                        </Button>
                        {isPdf(document.content) && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => window.open(document.content, '_blank')}
                            title="Open PDF"
                          >
                            <LucideFileText className="h-4 w-4" />
                            <span className="sr-only">Open PDF</span>
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditModal(document)}
                          title="Edit Document"
                        >
                          <LucideEdit className="h-4 w-4" />
                          <span className="sr-only">Edit</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openDeleteModal(document)}
                          title="Delete Document"
                          className="text-red-500 hover:text-red-700"
                        >
                          <LucideTrash className="h-4 w-4" />
                          <span className="sr-only">Delete</span>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    {loading ? (
                      <div className="flex justify-center items-center h-12">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                        <span className="ml-2">Loading...</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center">
                        <p>No documents found</p>
                        <Button 
                          variant="link"
                          onClick={openCreateModal} 
                          className="mt-2"
                        >
                          Create your first document
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
      
      {/* View Document Modal */}
      <Modal
        isOpen={isViewModalOpen}
        onClose={closeViewModal}
        title="View Document"
        size="lg"
      >
        {selectedDocument && (
          <div className="space-y-6">
            <div>
              <Typography variant="h4" className="mb-2">{selectedDocument.title}</Typography>
              
              <div className="mb-4 flex flex-wrap items-center gap-4">
                {getDocumentTypeBadge(selectedDocument.document_type)}
                {getDocumentStatusBadge(selectedDocument.status)}
                <span className="text-sm text-gray-500">
                  Version: {selectedDocument.version}
                </span>
                <span className="text-sm text-gray-500">
                  Created: {formatDate(selectedDocument.created_at)}
                </span>
                {selectedDocument.expiry_date && (
                  <span className="text-sm text-gray-500">
                    Expires: {formatDate(selectedDocument.expiry_date)}
                  </span>
                )}
              </div>
              
              <div>
                <p className="text-sm font-medium mb-2">Content:</p>
                {isPdf(selectedDocument.content) ? (
                  <div className="flex flex-col gap-2">
                    <p className="text-sm text-gray-600">This document is stored as a PDF file.</p>
                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => window.open(selectedDocument.content, '_blank')}
                        className="flex items-center gap-1"
                      >
                        <LucideFileText className="h-4 w-4" />
                        Open PDF
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => {
                          const link = document.createElement('a');
                          link.href = selectedDocument.content;
                          link.download = `${selectedDocument.title}.pdf`;
                          link.click();
                        }}
                        className="flex items-center gap-1"
                      >
                        <LucideDownload className="h-4 w-4" />
                        Download
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-md whitespace-pre-wrap max-h-[500px] overflow-y-auto">
                    {selectedDocument.content}
                  </div>
                )}
              </div>
            </div>
            
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={closeViewModal}>
                Close
              </Button>
              <Button onClick={() => {
                closeViewModal();
                openEditModal(selectedDocument);
              }}>
                Edit Document
              </Button>
            </div>
          </div>
        )}
      </Modal>
      
      {/* Edit Document Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={closeEditModal}
        title="Edit Document"
        size="lg"
      >
        {selectedDocument && (
          <div className="space-y-6">
            <div className="grid gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Title *</label>
                <Input
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Document Type</label>
                  <select
                    name="document_type"
                    className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                    value={formData.document_type}
                    onChange={handleInputChange}
                  >
                    {Object.values(DocumentType).map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-1">Version *</label>
                  <Input
                    name="version"
                    value={formData.version}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-1">Status</label>
                  <select
                    name="status"
                    className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                    value={formData.status}
                    onChange={handleInputChange}
                  >
                    {Object.values(DocumentStatus).map((status) => (
                      <option key={status} value={status}>{status}</option>
                    ))}
                  </select>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Expiry Date (optional)</label>
                <Input
                  name="expiry_date"
                  type="date"
                  value={formData.expiry_date}
                  onChange={handleInputChange}
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Content *</label>
                {isPdf(selectedDocument.content) ? (
                  <div>
                    <p className="text-sm text-gray-600 mb-2">This document is stored as a PDF file at:</p>
                    <Input
                      name="content"
                      value={formData.content}
                      onChange={handleInputChange}
                      required
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      To change the PDF file, enter a new file path or upload a new document.
                    </p>
                  </div>
                ) : (
                  <textarea
                    name="content"
                    className="w-full min-h-[300px] rounded-md border border-input px-3 py-2 text-sm"
                    value={formData.content}
                    onChange={handleInputChange}
                    required
                  ></textarea>
                )}
              </div>
            </div>
            
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={closeEditModal}>
                Cancel
              </Button>
              <Button 
                variant="default"
                onClick={updateDocument}
                disabled={!formData.title || !formData.content || !formData.version}
              >
                Save Changes
              </Button>
            </div>
          </div>
        )}
      </Modal>
      
      {/* Create Document Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={closeCreateModal}
        title="Create Document"
        size="lg"
      >
        <div className="space-y-6">
          <div className="grid gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Title *</label>
              <Input
                name="title"
                value={formData.title}
                onChange={handleInputChange}
                required
              />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Document Type</label>
                <select
                  name="document_type"
                  className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                  value={formData.document_type}
                  onChange={handleInputChange}
                >
                  {Object.values(DocumentType).map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Version *</label>
                <Input
                  name="version"
                  value={formData.version}
                  onChange={handleInputChange}
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Status</label>
                <select
                  name="status"
                  className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                  value={formData.status}
                  onChange={handleInputChange}
                >
                  {Object.values(DocumentStatus).map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-1">Expiry Date (optional)</label>
              <Input
                name="expiry_date"
                type="date"
                value={formData.expiry_date}
                onChange={handleInputChange}
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-1">Content *</label>
              <div className="flex flex-col gap-2">
                <div className="flex gap-2 items-center mb-2">
                  <input
                    type="radio"
                    id="text-content"
                    name="content-type"
                    defaultChecked
                  />
                  <label htmlFor="text-content" className="text-sm">Text Content</label>
                  
                  <input
                    type="radio"
                    id="pdf-path"
                    name="content-type"
                    className="ml-4"
                  />
                  <label htmlFor="pdf-path" className="text-sm">PDF Path</label>
                </div>
                
                <textarea
                  name="content"
                  className="w-full min-h-[300px] rounded-md border border-input px-3 py-2 text-sm"
                  value={formData.content}
                  onChange={handleInputChange}
                  required
                  placeholder="Enter document content or PDF path (e.g., /src/assets/documents/filename.pdf)"
                ></textarea>
              </div>
            </div>
          </div>
          
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={closeCreateModal}>
              Cancel
            </Button>
            <Button 
              variant="default"
              onClick={createDocument}
              disabled={!formData.title || !formData.content || !formData.version}
            >
              Create Document
            </Button>
          </div>
        </div>
      </Modal>
      
      {/* Delete Document Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={closeDeleteModal}
        title="Delete Document"
      >
        {selectedDocument && (
          <div className="space-y-6">
            <div>
              <LucideAlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
              <Typography variant="h4" className="text-center mb-2">Confirm Deletion</Typography>
              <p className="text-center">
                Are you sure you want to delete the document "{selectedDocument.title}"? This action cannot be undone.
              </p>
            </div>
            
            <div className="flex justify-center gap-4">
              <Button variant="outline" onClick={closeDeleteModal}>
                Cancel
              </Button>
              <Button 
                variant="destructive"
                onClick={deleteDocument}
              >
                Delete Document
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AdminDocuments;