import React from "react";
import { Button } from "./ui/button";
import { Typography } from "./ui/typography";

const NewsletterCTA = () => {
  return (
    <section
      id="newsletter"
      className="flex flex-col w-full h-fitjustify-center items-center bg-gray-100 dark:bg-background-lighter p-8"
    >
      <Typography variant="h2" className="my-4 mr-auto">
        Sign up to our newsletter
      </Typography>
      <div className="flex flex-col lg:flex-row h-full w-full justify-center items-center bg-cover bg-center lg:h-[600px] ">
        <section className="flex flex-col w-full lg:w-[1000px] h-full items-center justify-center">
          <aside className="flex flex-col bg-opacity-70 min-w-fit w-[240px] lg:w-[320px] p-4 rounded-2xl items-center sm:border-2 border-accent lg:bg-background ">
            <Typography variant="h4" className="my-2 w-64 min-w-64 text-center">
              Our newsletter
            </Typography>
            <Typography variant="ul" className="my-2 w-64 min-w-64 text-start">
              <Typography variant="p" asChild>
                <li>Information about our new services</li>
              </Typography>
              <Typography variant="p" asChild>
                <li>Notifications about new articles</li>
              </Typography>
              <Typography variant="p" asChild>
                <li>Exciting updates on new green tech</li>
              </Typography>
            </Typography>
            <Typography variant="h4" className="my-2 w-64 min-w-64">
              The best part is that it is completely customizable so you only
              get the articles you care about.
            </Typography>

            <nav className="flex flex-col gap-2 mt-2 w-40 items-center">
              <Button
                type="button"
                onClick={() => (window.location.href = "/register")}
                className="w-full"
              >
                Sign Up Now
              </Button>
              <Button
                variant={"outline"}
                type="button"
                onClick={() => (window.location.href = "/articles")}
                className="w-full bg-transparent"
              >
                View Articles
              </Button>
            </nav>
          </aside>
        </section>
        <div className="hidden lg:flex flex-col h-full w-full justify-center items-center bg-cover bg-center p-8"></div>
      </div>
    </section>
  );
};

export default NewsletterCTA;
