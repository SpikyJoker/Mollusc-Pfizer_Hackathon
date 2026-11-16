import { Container } from "@/components/ui/container";
import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import LoadingSpinner from "@/components/ui/loading-indicator";
import documents_json from "@/assets/documents.json";
import { Typography } from "@/components/ui/typography";
import { Button } from "@/components/ui/button";
import axios from "axios";

const Document = () => {
    const [document, setDocument] = useState<typeof documents_json[number] | null>(null);
    const params = useParams<{ title: string }>();
    const [loading, setLoading] = useState(true);
    const docTitle = params?.title?.replace('%20', ' ');
    const content = document?.content;

    const fetchDocument = async () => {
        try {
            const response = await axios.get(`http://localhost:8000/documents/${docTitle}`);
            setDocument(response.data);
        } catch (error) {
            console.error('Error fetching document:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (docTitle) {
            fetchDocument();
        }
    }, [docTitle]);

    if (!docTitle) return null;
    if (loading) {
        return (
            <Container className="p-8">
                <LoadingSpinner className="w-16 h-16" />
            </Container>
        );
    }
    // checks if content is a file path
    if (content && typeof content === "string" && content.endsWith(".pdf")) {
        return (
            <Container className="p-8 flex flex-col gap-2">
                <Typography variant="h1">{docTitle}</Typography>
                <object
                    data={`${content}#page=1`}
                    type="application/pdf"
                    width="100%"
                    height="600px"
                >
                    <iframe
                        src={`${content}#page=1`}
                        width="100%"
                        height="600px"
                        style={{ border: "none" }}
                    >
                        <p>
                            Your browser does not support PDFs.{" "}
                            <a href={`${content}`} target="_blank" rel="noopener noreferrer">
                                Download the PDF
                            </a>
                            .
                        </p>
                    </iframe>
                </object>
            </Container>
        );
    }
    else if (content && typeof content === "string") {
        return (
            <Container className="p-8 flex flex-col gap-2">
                <Typography variant="h1">{docTitle}</Typography>
                <Typography variant="p" className="text-sm max-w-[800px]">
                    {content}
                </Typography>
            </Container>
        );
    }
    return (
        <Container className="p-8 flex flex-col gap-2">
            <h1 className="text-2xl font-bold">{docTitle}</h1>
            <p className="text-lg">
                Document not found. Please check the URL or contact support.
            </p>
            <Button
                variant="outline"
                className="mt-4"
                onClick={() => window.history.back()}
            >
                Go Back
            </Button>
            <a
                href="/legal"
                className="text-blue-500 underline mt-2"
            >
                View all legal documents
            </a>
        </Container>
    );
};

export default Document;
