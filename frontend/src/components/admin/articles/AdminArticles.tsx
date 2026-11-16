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
  LucideTag,
  LucideFilter,
  LucideRefreshCw
} from 'lucide-react';
import axios from 'axios';
import { useAuth } from '@/context/AuthContext';
import { logAdminChange } from '../utils/adminLogger';
import { Modal } from '@/components/ui/modal';
import { AdminContentProps } from '../types/AdminContent';
import { ChangeType } from '@/types/admin-change';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface Article {
  article_id: number;
  title: string;
  content: string;
  author_id: string;
  status: 'published' | 'draft' | 'archived';
  views: number;
  created_at: string;
  last_modified_at: string;
  last_modified_by: string;
  author_name?: string;
  tags: string[];
}

interface Tag {
  tag_id: number;
  name: string;
  description?: string;
}

const AdminArticles: React.FC<AdminContentProps> = () => {
  const { user: currentUser } = useAuth();
  const [articles, setArticles] = useState<Article[]>([]);
  const [filteredArticles, setFilteredArticles] = useState<Article[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [changeSuccess, setChangeSuccess] = useState<string | null>(null);
  const [changeError, setChangeError] = useState<string | null>(null);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [refreshing, setRefreshing] = useState(false);
  
  // Form data for create/edit
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    status: 'draft' as 'published' | 'draft' | 'archived',
    tags: [] as string[]
  });

  // Fetch articles data
  const fetchArticles = async () => {
    try {
      setLoading(true);
      // Get articles from the API
      const response = await axios.get('http://localhost:8000/articles/');
      
      const articlesData = response.data.articles || [];
      const tagsData = response.data.tags || [];
      
      setArticles(articlesData);
      setFilteredArticles(articlesData);
      setTags(tagsData);
      
      setLoading(false);
    } catch (error) {
      console.error('Error fetching articles:', error);
      setChangeError('Failed to load article data');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArticles();
  }, []);
  
  // Filter articles based on search term and status filter
  useEffect(() => {
    let filtered = [...articles];
    
    // Apply status filter first
    if (statusFilter !== 'all') {
      filtered = filtered.filter(article => article.status === statusFilter);
    }
    
    // Then apply search term filter
    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase();
      filtered = filtered.filter(article => {
        const tagsMatch = article.tags ? article.tags.some(tag => 
          tag.toLowerCase().includes(searchLower)
        ) : false;
        
        return (
          article.title.toLowerCase().includes(searchLower) ||
          article.content.toLowerCase().includes(searchLower) ||
          article.status.toLowerCase().includes(searchLower) ||
          tagsMatch
        );
      });
    }
    
    setFilteredArticles(filtered);
  }, [articles, searchTerm, statusFilter]);

  // Refresh data
  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchArticles();
    setRefreshing(false);
  };

  // Open modals
  const openViewModal = (article: Article) => {
    setSelectedArticle(article);
    setIsViewModalOpen(true);
  };
  
  const openEditModal = (article: Article) => {
    setSelectedArticle(article);
    setFormData({
      title: article.title,
      content: article.content,
      status: article.status,
      tags: article.tags || []
    });
    setSelectedTags(article.tags || []);
    setIsEditModalOpen(true);
  };
  
  const openDeleteModal = (article: Article) => {
    setSelectedArticle(article);
    setIsDeleteModalOpen(true);
  };
  
  const openCreateModal = () => {
    setFormData({
      title: '',
      content: '',
      status: 'draft',
      tags: []
    });
    setSelectedTags([]);
    setIsCreateModalOpen(true);
  };
  
  // Close modals
  const closeViewModal = () => {
    setIsViewModalOpen(false);
    setSelectedArticle(null);
  };
  
  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setSelectedArticle(null);
  };
  
  const closeDeleteModal = () => {
    setIsDeleteModalOpen(false);
    setSelectedArticle(null);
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
  
  const handleTagToggle = (tagName: string) => {
    setSelectedTags(prevSelectedTags => {
      if (prevSelectedTags.includes(tagName)) {
        return prevSelectedTags.filter(tag => tag !== tagName);
      } else {
        return [...prevSelectedTags, tagName];
      }
    });
  };
  
  // CRUD operations
  const createArticle = async () => {
    if (!currentUser) return;
    
    try {
      const newArticle = {
        title: formData.title,
        content: formData.content,
        author_id: currentUser.user_id,
        status: formData.status,
        tags: selectedTags,
        views: 0
      };
      
      // Make API call to create article
      const response = await axios.post('http://localhost:8000/articles/', newArticle);
      
      // Update state with the new article
      const createdArticle = response.data;
      setArticles(prevArticles => [...prevArticles, createdArticle]);
      
      // Log admin change
      await logAdminChange({
        change_id: undefined,
        admin_id: currentUser.user_id,
        change_type: ChangeType.Create,
        table_affected: 'Articles',
        record_id: createdArticle.article_id.toString(),
        new_value: JSON.stringify(createdArticle),
        old_value: undefined
      });
      
      setChangeSuccess('Article created successfully');
      closeCreateModal();
      setTimeout(() => setChangeSuccess(null), 3000);
      
      // Refresh to ensure we have the latest data
      fetchArticles();
      
    } catch (error) {
      console.error('Error creating article:', error);
      setChangeError('Failed to create article');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  const updateArticle = async () => {
    if (!selectedArticle || !currentUser) return;
    
    try {
      const updatedArticle = {
        title: formData.title,
        content: formData.content,
        status: formData.status,
        tags: selectedTags,
        last_modified_by: currentUser.user_id
      };
      
      // Store the old article for logging
      const oldArticle = selectedArticle;
      
      // Make API call to update article
      await axios.put(`http://localhost:8000/articles/${selectedArticle.article_id}`, updatedArticle);
      
      // Update state directly
      const updatedArticles = articles.map(article => 
        article.article_id === selectedArticle.article_id
          ? { 
              ...article, 
              ...updatedArticle, 
              last_modified_at: new Date().toISOString() 
            }
          : article
      );
      
      setArticles(updatedArticles);
      
      // Log admin change
      await logAdminChange({
        change_id: undefined,
        admin_id: currentUser.user_id,
        change_type: ChangeType.Update,
        table_affected: 'Articles',
        record_id: selectedArticle.article_id.toString(),
        new_value: JSON.stringify(updatedArticle),
        old_value: JSON.stringify(oldArticle)
      });
      
      setChangeSuccess('Article updated successfully');
      closeEditModal();
      setTimeout(() => setChangeSuccess(null), 3000);
      
      // Refresh to ensure we have the latest data
      fetchArticles();
      
    } catch (error) {
      console.error('Error updating article:', error);
      setChangeError('Failed to update article');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  const deleteArticle = async () => {
    if (!selectedArticle || !currentUser) return;
    
    try {
      // Make API call to delete article
      await axios.delete(`http://localhost:8000/articles/${selectedArticle.article_id}`);
      
      // Update state directly
      setArticles(articles.filter(article => article.article_id !== selectedArticle.article_id));
      
      // Log admin change
      await logAdminChange({
        change_id: undefined,
        admin_id: currentUser.user_id,
        change_type: ChangeType.Delete,
        table_affected: 'Articles',
        record_id: selectedArticle.article_id.toString(),
        new_value: undefined,
        old_value: JSON.stringify(selectedArticle)
      });
      
      setChangeSuccess('Article deleted successfully');
      closeDeleteModal();
      setTimeout(() => setChangeSuccess(null), 3000);
      
      // Refresh to ensure we have the latest data
      fetchArticles();
      
    } catch (error) {
      console.error('Error deleting article:', error);
      setChangeError('Failed to delete article');
      setTimeout(() => setChangeError(null), 3000);
    }
  };
  
  // Helper functions
  const formatDate = (dateString: string): string => {
    try {
      return new Date(dateString).toLocaleString();
    } catch (error) {
      return 'Invalid date';
    }
  };
  
  // Get tags display for table
  const getTagsDisplay = (tagsList: string[]): React.ReactNode => {
    if (!tagsList || tagsList.length === 0) return '-';
    
    return (
      <div className="flex flex-wrap gap-1">
        {tagsList.slice(0, 3).map((tag, index) => (
          <Badge key={index} variant="outline" className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300">
            {tag}
          </Badge>
        ))}
        {tagsList.length > 3 && (
          <Badge variant="outline" className="bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300">
            +{tagsList.length - 3}
          </Badge>
        )}
      </div>
    );
  };
  
  // Truncate content for display in table
  const truncateContent = (content: string, maxLength = 100): string => {
    if (!content) return '';
    if (content.length <= maxLength) return content;
    return content.substring(0, maxLength) + '...';
  };

  // Get status badge
  const getStatusBadge = (status: string): React.ReactNode => {
    const badgeStyles = {
      published: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
      draft: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
      archived: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300'
    };
    
    return (
      <Badge className={`${badgeStyles[status as keyof typeof badgeStyles]}`}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };
  
  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        <span className="ml-2">Loading articles data...</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 min-w-0 w-full p-2 sm:p-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <Typography variant="h2">Articles Management</Typography>
        <Button variant="default" onClick={openCreateModal}>
          <LucidePlus className="mr-2 h-4 w-4" /> 
          Create Article
        </Button>
      </div>
      
      {/* Search and filters */}
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
        <div className="relative flex-grow">
          <LucideSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            type="search"
            placeholder="Search articles by title, content, or tag..."
            className="pl-10"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="flex gap-2">
          <select
            className="h-10 rounded-md border border-input px-3 text-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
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
      
      {/* Articles table */}
      <Card>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">ID</TableHead>
                <TableHead>Title</TableHead>
                <TableHead className="hidden sm:table-cell">Content</TableHead>
                <TableHead className="hidden md:table-cell">Tags</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Created</TableHead>
                <TableHead className="hidden lg:table-cell">Views</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredArticles.length > 0 ? (
                filteredArticles.map((article) => (
                  <TableRow key={article.article_id}>
                    <TableCell>{article.article_id}</TableCell>
                    <TableCell className="font-medium">{article.title}</TableCell>
                    <TableCell className="hidden sm:table-cell">{truncateContent(article.content)}</TableCell>
                    <TableCell className="hidden md:table-cell">{getTagsDisplay(article.tags)}</TableCell>
                    <TableCell>{getStatusBadge(article.status)}</TableCell>
                    <TableCell className="hidden md:table-cell">{formatDate(article.created_at)}</TableCell>
                    <TableCell className="hidden lg:table-cell">{article.views}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openViewModal(article)}
                          title="View Article"
                        >
                          <LucideEye className="h-4 w-4" />
                          <span className="sr-only">View</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditModal(article)}
                          title="Edit Article"
                        >
                          <LucideEdit className="h-4 w-4" />
                          <span className="sr-only">Edit</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openDeleteModal(article)}
                          title="Delete Article"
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
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    {loading ? (
                      <div className="flex justify-center items-center h-12">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                        <span className="ml-2">Loading...</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center">
                        <p>No articles found</p>
                        <Button 
                          variant="link"
                          onClick={openCreateModal} 
                          className="mt-2"
                        >
                          Create your first article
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
      
      {/* View Article Modal */}
      <Modal
        isOpen={isViewModalOpen}
        onClose={closeViewModal}
        title="View Article"
        size="lg"
      >
        {selectedArticle && (
          <div className="space-y-6">
            <div>
              <Typography variant="h4" className="mb-2">{selectedArticle.title}</Typography>
              
              <div className="mb-4">
                <div className="flex flex-wrap items-center gap-2">
                  {getStatusBadge(selectedArticle.status)}
                  <span className="text-sm text-gray-500">
                    Created: {formatDate(selectedArticle.created_at)}
                  </span>
                  <span className="text-sm text-gray-500">
                    Views: {selectedArticle.views}
                  </span>
                </div>
              </div>
              
              <div className="mb-4">
                <p className="text-sm font-medium mb-1">Tags:</p>
                <div className="flex flex-wrap gap-1">
                  {selectedArticle.tags && selectedArticle.tags.length > 0 ? (
                    selectedArticle.tags.map((tag, index) => (
                      <Badge key={index} variant="outline" className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300">
                        {tag}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-sm text-gray-500">No tags</span>
                  )}
                </div>
              </div>
              
              <div>
                <p className="text-sm font-medium mb-2">Content:</p>
                <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-md whitespace-pre-wrap max-h-[500px] overflow-y-auto">
                  {selectedArticle.content}
                </div>
              </div>
            </div>
            
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={closeViewModal}>
                Close
              </Button>
              <Button onClick={() => {
                closeViewModal();
                openEditModal(selectedArticle);
              }}>
                Edit Article
              </Button>
            </div>
          </div>
        )}
      </Modal>
      
      {/* Edit Article Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={closeEditModal}
        title="Edit Article"
        size="lg"
      >
        {selectedArticle && (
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
              
              <div>
                <label className="block text-sm font-medium mb-1">Status</label>
                <select
                  name="status"
                  className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                  value={formData.status}
                  onChange={handleInputChange}
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Tags</label>
                <div className="flex flex-wrap gap-2 p-3 border rounded-md">
                  {tags.map(tag => (
                    <div
                      key={tag.tag_id}
                      className={`px-3 py-1 rounded-full cursor-pointer transition ${
                        selectedTags.includes(tag.name)
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
                      }`}
                      onClick={() => handleTagToggle(tag.name)}
                    >
                      <span className="text-sm">{tag.name}</span>
                    </div>
                  ))}
                  {tags.length === 0 && (
                    <p className="text-sm text-gray-500">No tags available</p>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-1">Click on tags to select/deselect them</p>
              </div>
              
              <div>
                <label className="block text-sm font-medium mb-1">Content *</label>
                <textarea
                  name="content"
                  className="w-full min-h-[300px] rounded-md border border-input px-3 py-2 text-sm"
                  value={formData.content}
                  onChange={handleInputChange}
                  required
                ></textarea>
              </div>
            </div>
            
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={closeEditModal}>
                Cancel
              </Button>
              <Button 
                variant="default"
                onClick={updateArticle}
                disabled={!formData.title || !formData.content}
              >
                Save Changes
              </Button>
            </div>
          </div>
        )}
      </Modal>
      
      {/* Create Article Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={closeCreateModal}
        title="Create Article"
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
            
            <div>
              <label className="block text-sm font-medium mb-1">Status</label>
              <select
                name="status"
                className="w-full h-9 rounded-md border border-input px-3 py-1 text-sm"
                value={formData.status}
                onChange={handleInputChange}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-1">Tags</label>
              <div className="flex flex-wrap gap-2 p-3 border rounded-md max-h-[150px] overflow-y-auto">
                {tags.map(tag => (
                  <div
                    key={tag.tag_id}
                    className={`px-3 py-1 rounded-full cursor-pointer transition ${
                      selectedTags.includes(tag.name)
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'
                    }`}
                    onClick={() => handleTagToggle(tag.name)}
                  >
                    <span className="text-sm">{tag.name}</span>
                  </div>
                ))}
                {tags.length === 0 && (
                  <p className="text-sm text-gray-500">No tags available</p>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-1">Click on tags to select/deselect them</p>
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-1">Content *</label>
              <textarea
                name="content"
                className="w-full min-h-[300px] rounded-md border border-input px-3 py-2 text-sm"
                value={formData.content}
                onChange={handleInputChange}
                required
                placeholder="Write your article content here..."
              ></textarea>
            </div>
          </div>
          
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={closeCreateModal}>
              Cancel
            </Button>
            <Button 
              variant="default"
              onClick={createArticle}
              disabled={!formData.title || !formData.content}
            >
              Create Article
            </Button>
          </div>
        </div>
      </Modal>
      
      {/* Delete Article Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={closeDeleteModal}
        title="Delete Article"
      >
        {selectedArticle && (
          <div className="space-y-6">
            <div>
              <LucideAlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
              <Typography variant="h4" className="text-center mb-2">Confirm Deletion</Typography>
              <p className="text-center">
                Are you sure you want to delete the article "{selectedArticle.title}"? This action cannot be undone.
              </p>
            </div>
            
            <div className="flex justify-center gap-4">
              <Button variant="outline" onClick={closeDeleteModal}>
                Cancel
              </Button>
              <Button 
                variant="destructive"
                onClick={deleteArticle}
              >
                Delete Article
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AdminArticles;