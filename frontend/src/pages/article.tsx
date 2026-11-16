import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Typography } from "@/components/ui/typography";
import { Container } from "@/components/ui/container";
import { useState, useEffect } from "react";
import article_json from "@/assets/articles.json";
//article_json data dictionary
// article_id
// title
// content
// author_id
// status
// tags
// created_at
// last_modified_by
// last_modified_at
import tags_json from "@/assets/tags.json";
import { useParams } from "react-router-dom";
import { useNavigate } from "react-router-dom";
import LoadingSpinner from "@/components/ui/loading-indicator";
import axios from "axios";
import ErrorMessage from "@/components/error-message";

const Article = () => {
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

  const [article, setArticle] = useState<ArticleType | null>(null);
  const [tags, setTags] = useState<TagType[]>([]);
  const [errorMessage, setErrorMessage] = useState('');
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const articleId = id ? Number(id) : null;
  
  const fetchArticleAndTags = async () => {
    try {
      const response = await axios.get("http://localhost:8000/articles/");
      setArticle(response.data.articles.find(
        (article: ArticleType) => article.article_id === articleId
      ));
      setTags(response.data.tags);
    } catch (error) {
      setErrorMessage("Error fetching article data. Please try again later.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArticleAndTags();
  }, [articleId]);

  if (!id) return null;
  if (loading) {
    return (
      <Container className="p-8">
        <LoadingSpinner className="w-16 h-16" />
      </Container>
    );
  }

  if (errorMessage) {
    return (
      <Container className="p-8">
        <ErrorMessage 
          message={errorMessage}
          className="m-2 sm:m-8"
          titleClassName="w-fit"
          messageClassName="w-fit"
          linkText="Return to articles list"
          linkHref="/articles"
        />
      </Container>
    );
  }

  return (
    <Container className="sm:p-8">
      <Card className="w-full max-w-[800px] p-8 rounded-none max-sm:border-0">
        <Typography variant={"h1"}>{article?.title}</Typography>
        <section id="article tags" className="flex flex-row flex-wrap gap-4">
          {((Array.isArray(article?.tags)
            ? article.tags
            : (typeof article?.tags === "string" ? JSON.parse(article?.tags) : []))
          ).map((tag: number) => {
            const _tag = tags.find((t) => t.tag_id === tag);
            return (
              <p
                key={tag}
                style={{ color: _tag?.tag_color }}
                className="text-xs font-semibold rounded-full p-2"
              >
                {_tag?.tag_name}
              </p>
            );
          })}
        </section>
        <Typography variant={"p"}>{article?.content}</Typography>
      </Card>
    </Container>
  );
};

export default Article;
