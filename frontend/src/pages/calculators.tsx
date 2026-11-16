import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Typography } from "@/components/ui/typography";

const Calculators = () => {
  const navigate = useNavigate();

  return (
    <Container className="min-h-screen flex flex-col items-center gap-8 p-8">
      <Typography variant="h1" className="text-center my-8">
        Calculator Tools
      </Typography>
      <Typography variant="p" className="text-center mb-4">
        Choose one of the calculators below to get started.
      </Typography>
      <div className="flex flex-col sm:flex-row gap-4">
        <Button
          variant="default"
          onClick={() => navigate("/calculators/carbon-footprint")}
          className="w-full sm:w-auto"
        >
          Carbon Footprint Calculator
        </Button>
        <Button
          variant="default"
          onClick={() => navigate("/calculators/energy-usage")}
          className="w-full sm:w-auto"
        >
          Energy Usage Calculator
        </Button>
      </div>
    </Container>
  );
};

export default Calculators;
