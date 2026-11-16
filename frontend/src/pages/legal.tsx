import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Typography } from '@/components/ui/typography';
import { Container } from '@/components/ui/container';
import { useState, useEffect } from 'react';
import axios from 'axios';
import LoadingSpinner from '@/components/ui/loading-indicator';
import ErrorMessage from '@/components/error-message';

interface DocumentType {
  document_id: number;
  document_type: string;
  title: string;
  content: string;
  version: string;
  status: 'active' | 'inactive' | 'expired';
  expiry_date: string | null;
  created_by: number;
  created_at: string;
}

const Legal = () => {
  const navigate = useNavigate();
  const [documents, setDocuments] = useState<DocumentType[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredDocuments, setFilteredDocuments] = useState<DocumentType[]>([]);
  const [errorMessage, setErrorMessage] = useState('');

  const fetchLegalDocuments = async () => {
    try {
      const response = await axios.get('http://localhost:8000/documents/');
      let data = response.data;
      // If the response is a JSON string, parse it into an object before using it.
      if (typeof data === 'string') {
        data = JSON.parse(data);
      }
      setDocuments(data);
    } catch (error) {
      setErrorMessage('Error fetching legal documents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLegalDocuments();
  }, []);

  useEffect(() => {
    setFilteredDocuments(documents.filter((document) =>
      document.title.toLowerCase().includes(searchQuery.toLowerCase())
    ));
  }, [searchQuery, documents]);

  if (loading) {
    return (
      <Container className='p-8'>
        <LoadingSpinner className='w-16 h-16' />
      </Container>
    );
  }


  return (
    <>
      <Typography variant='h1' className='text-center p-8 font-display'>Legal Documents</Typography>
      <Container className='w-full h-fit min-h-full flex flex-col lg:flex-row-reverse sm:p-8 items-center lg:items-start gap-8'>
        <Container className='p-2 sm:p-8 flex flex-col xl:w-[480px] h-full bg-background-darker sm:rounded-lg text-accent lg:w-[300px]' id='search-container'>
          <input
            type='text'
            placeholder='Search documents...'
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
            }}
            className='border p-2 rounded w-full mb-4'
          />
        </Container>
        <Container className='w-full grid grid-cols-1 sm:grid-cols-2 gap-4 grid-flow-row h-full flex-1' id='articles-list'>
          {errorMessage && (
            <ErrorMessage 
              message={errorMessage}
              className="col-span-full m-2 sm:m-8"
              titleClassName="w-fit"
              messageClassName="w-fit"
              linkText="Contact support."
            />
          )}
          {filteredDocuments.length === 0 ? (
            <Typography variant={'h4'} className='text-center'>No documents found.</Typography>
          ) :  (
            filteredDocuments.map((document) => (
                
              <Card key={document.document_id} className='min-h-fit h-full p-1 sm:p-4 w-full max-w-[300px] md:max-w-[560px] mx-auto'>
                <CardHeader className='max-md:p-1'>
                  <Typography variant={'h4'} className='min-w-fit'>{document.title}</Typography>
                </CardHeader>
                <CardAction className='mt-auto'>
                  <Button onClick={() => { 
                    navigate(`/legal/${document.title}`); 
                  }}>Read</Button>
                </CardAction>
              </Card>
            ))
          )}
        </Container>
      </Container>
    </>
  );
};

export default Legal;
