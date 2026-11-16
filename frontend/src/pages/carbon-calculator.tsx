import { Container } from "@/components/ui/container";
import { Typography } from "@/components/ui/typography";

const CarbonCalculator = () => {
  return (
    <Container className="min-h-screen flex flex-col items-center gap-8 p-2 md:p-8">
      <Typography variant="h1" className="text-center my-8">
        Carbon Footprint Calculator
      </Typography>
      <section
        className="w-fit bg-white border-accent border-4 rounded-lg shadow-lg"
        id="Carbon-Calculator"
      >
        <iframe
          className="w-full min-[300px]:w-[280px] sm:w-[560px] md:w-[700px] lg:w-[900px] h-[500px] md:h-[600px] lg:h-[700px]"
          src="https://calculator.carbonfootprint.com/calculator.aspx"
        ></iframe>
      </section>

      <section className="w-full my-4" id="Footprint-Reduction">
        <Typography variant="h2" className="text-start mb-4 w-fit">
          Want to reduce your carbon footprint?
        </Typography>
        <Container className="flex flex-col items-start gap-4 p-2 md:p-8">
          <section
            className="w-full border-b-2 pb-1 border-border my-4"
            id="Consultations"
          >
            <Typography variant={"lead"}>Consultations </Typography>
            <Typography variant="p">
              Our team can help you identify areas for improvement and provide
              tailored recommendations to reduce your carbon emissions.
              <br />
              For personalized advice, consider{" "}
              <a
                href="/bookings/consultations"
                target="_blank"
                rel="noopener noreferrer"
                className="text-link hover:text-link-hover active:text-link-active underline"
              >
                booking a consultation with our experts.
              </a>{" "}
            </Typography>
          </section>
          <section
            className="w-full border-b-2 pb-1 border-border my-4"
            id="Installations"
          >
            <Typography variant={"lead"}>Installations </Typography>
            <Typography variant="p">
              Already got a plan in mind? We can help make it real! Our team of
              experts can assist you in making the necessary changes to your
              lifestyle or business practices to achieve your carbon reduction
              goals.
              <br />
              <a
                href="/bookings/installations"
                target="_blank"
                rel="noopener noreferrer"
                className="text-link hover:text-link-hover active:text-link-active underline"
              >
                You can find our installation services, here.
              </a>{" "}
            </Typography>
          </section>
          <section
            className="w-full border-b-2 pb-1 border-border my-4"
            id="Articles"
          >
            <Typography variant={"lead"}>Articles </Typography>
            <Typography variant="p">
              We have a range of articles and resources to help you understand
              and reduce your carbon footprint. Check out our resources to learn
              more about carbon emissions, energy efficiency, and sustainable
              practices.
              <br />
              You can also explore{" "}
              <a
                href="/articles"
                target="_blank"
                rel="noopener noreferrer"
                className="text-link hover:text-link-hover active:text-link-active underline"
              >
                our Articles
              </a>
            </Typography>
          </section>
        </Container>
      </section>
    </Container>
  );
};

export default CarbonCalculator;
