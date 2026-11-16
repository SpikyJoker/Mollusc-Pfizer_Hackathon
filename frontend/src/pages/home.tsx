import { useState, FormEvent, ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Typography } from "@/components/ui/typography";
import { Container } from "@/components/ui/container";
import { Alert } from "@/components/ui/alert";
import Hero from "@/components/hero";
import DocumentFilter from "@/components/document-filter";
import Testimonials from "@/components/testimonials";
import NewsletterCTA from "@/components/newsletter-cta";

const Home = () => {
  return (
    <>
      <Hero />
      <DocumentFilter />
    </>
  );
};

export default Home;
