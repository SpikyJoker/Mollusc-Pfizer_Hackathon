import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Typography } from '@/components/ui/typography';
import { Container } from '@/components/ui/container';
import { useState, useEffect } from 'react';
import axios from "axios";
import LoadingSpinner from '@/components/ui/loading-indicator';
import { Input } from '@/components/ui/input';
import ErrorMessage from '@/components/error-message';

const Articles = () => {
  interface ArticleType {
  article_id: number;
  title: string;
  content: string;
  author_id: number;
  status: string;
  tags: number[];
  created_at: string;
  last_modified_by: number;
  last_modified_at: string;
};
interface TagType {
  tag_id: number;
  tag_name: string;
  tag_color: string;
};

  const navigate = useNavigate();
  const [articles, setArticles] = useState<ArticleType[]>([]);
  const [tags, setTags] = useState<TagType[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTags, setSelectedTags] = useState<number[]>([]);
  const [selectedType, setSelectedType] = useState('all');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const fetchArticleAndTags = async () => {
      try {
        const response = await axios.get("http://localhost:8000/articles/");
        setArticles(response.data.articles);
        setTags(response.data.tags);
      } catch (error) {
        setErrorMessage("Error fetching articles or tags:");
      } finally {
        setLoading(false);
      }
    };
    fetchArticleAndTags();
  }, []);

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedType(event.target.value);
  };

  const filteredArticles = articles.filter((article) => {
    const matchesSearch = article.title.toLowerCase().includes(searchQuery.toLowerCase());
    let matchesTags = true;
    if (selectedType === 'all') {
      matchesTags = selectedTags.length === 0 || selectedTags.every((tag) => article.tags.includes(tag));
    }
    else if (selectedType === 'any') {
      matchesTags = selectedTags.length === 0 || article.tags.some((tag) => selectedTags.includes(tag));
    }
    const result = matchesSearch && matchesTags;
    return result;
  });

  if (loading) {
    return (
      <Container className='p-8'>
        <LoadingSpinner className='w-16 h-16' />
      </Container>
    );
  }


  return (
    <>
      
      <Typography variant='h1' className='text-center p-8 font-display'>Articles</Typography>
      <Container className='w-full h-fit min-h-full flex flex-col lg:flex-row-reverse sm:p-8 items-center lg:items-start gap-8'>
        <Container className='p-2 sm:p-8 flex flex-col xl:w-[480px] h-full bg-background-darker sm:rounded-lg text-accent lg:w-[300px]' id='search-container'>
          <input
            type='text'
            placeholder='Search articles...'
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
            }}
            className='border p-2 rounded w-full mb-4'
          />
          <div className='flex flex-col sm:flex-row lg:flex-col gap-0 sm:gap-4 lg:gap-0 min-w-fit' id='tags-filter'>
            <span className="flex items-center mb-4">
              <Input
                name='include-type'
                type="radio"
                id="include-all-tags"
                className="w-4 mr-2 h-auto"
                value="all"
                defaultChecked={true}
                onChange={handleInputChange}
                />
              <label htmlFor="include-all-tags" className='my-auto'>
                Include all of the tags
              </label>
            </span>
            <span className="flex items-center mb-4">
              <Input
                name='include-type'
                type="radio"
                id="include-any-tags"
                className="w-4 mr-2 h-auto"
                value="any"
                onChange={handleInputChange}
              />
              <label htmlFor="include-any-tags" className='my-auto'>
                Include any of the tags
              </label>
            </span>
          </div>
          <div className='flex flex-wrap gap-2 mb-4'>
            {tags.map((tag) => (
              <button
                key={tag.tag_id}
                onClick={() => {
                  setSelectedTags((prev) => {
                    const updatedTags = prev.includes(tag.tag_id)
                      ? prev.filter((id) => id !== tag.tag_id)
                      : [...prev, tag.tag_id];
                    return updatedTags;
                  });
                }}
                className={`p-2 text-sm rounded shadow-md transition-all duration-200 font-semibold transform-all ${selectedTags.includes(tag.tag_id) ? 'bg-background-hover scale-95' : 'bg-background'}`}
                style={{ color: tag?.tag_color }}
              >
                {tag.tag_name}
              </button>
            ))}
          </div>
        </Container>
        <Container className='w-full grid grid-cols-1 sm:grid-cols-2 gap-4 grid-flow-row h-full flex-1 sm:py-8 py-2' id='articles-list'>
          {errorMessage ? (
            <ErrorMessage 
              message={errorMessage}
              className="col-span-full m-2 sm:m-8"
              titleClassName="w-fit"
              messageClassName="w-fit"
            />
          ) : filteredArticles.length === 0 ? (
            <Typography variant={'h4'} className='text-center'>No articles found.</Typography>
          ) : (
            filteredArticles.map((article) => (
              <Card key={article.article_id} className='min-h-fit h-full p-1 sm:p-4 w-full max-w-[300px] md:max-w-[560px] mx-auto'>
                <CardHeader className='max-md:p-1'>
                  <Typography variant={'h3'} className='min-w-fit'>{article.title}</Typography>
                </CardHeader>
                <CardFooter className='flex flex-row items-center gap-2 max-md:p-1'>
                  <CardDescription className='flex flex-row flex-wrap gap-4'>
                    {(Array.isArray(article.tags) ? article.tags : JSON.parse(article.tags)).map((tag: number) => {
                      const _tag = tags.find((t) => t.tag_id === tag);
                      return (
                        <p
                          key={tag}
                          style={{ color: _tag?.tag_color }}
                          className='text-xs font-semibold rounded-full p-2'
                        >
                          {_tag?.tag_name}
                        </p>
                      );
                    })}
                  </CardDescription>
                </CardFooter>
                <CardAction className='mt-auto'>
                  <Button onClick={() => { 
                    navigate(`/articles/${article.article_id}`); 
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

export default Articles;
