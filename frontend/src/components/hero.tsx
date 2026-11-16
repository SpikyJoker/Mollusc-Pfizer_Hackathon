import { Button, LoginButton } from "./ui/button";
import { Typography } from "./ui/typography";

const Hero = () => {
  return (
    <section
      id="hero"
      className="flex flex-col lg:flex-row w-full h-fit lg:h-[600px] justify-center items-center"
    >
      <section className="flex flex-col w-full lg:w-[1000px] h-full justify-center p-8">
        <Typography variant={"h1"}>
          Creating a more sustainable world.
        </Typography>
        <Typography variant={"p"}>
          Our mission is to save this planet from humanities harmful energy
          emissions. We offer a wide array of installations and consultations to
          save you money, and reduce your emissions. From Solar Panels, to Home
          Energy Management Systems, we can begin your journey to net zero.
        </Typography>
      </section>
      <div className="flex flex-col h-full w-full justify-center items-center bg-[url('/src/assets/solar-cells.jpg')] bg-cover bg-center p-8">
        <aside className="flex flex-col bg-background bg-opacity-70 w-[320px] lg:w-[400px] p-4 rounded-4xl shadow-lg shadow-accent dark:shadow-background items-center">
          <Typography
            variant={"h4"}
            className="font-readable font-semibold my-2 w-64 min-w-64 text-center"
          ></Typography>
          <nav className="flex flex-col gap-2 mt-2 w-40">
            <Button
              type="button"
              onClick={() => (window.location.href = "/calculators")}
              className="w-full"
            >
              Calculators
            </Button>
            <Button
              variant={"outline"}
              type="button"
              onClick={() => (window.location.href = "/articles")}
              className="w-full"
            >
              Articles
            </Button>
          </nav>
          <span className="flex flex-row mt-2 w-full items-center">
            <div className="border-b-2 border-gray-300 w-full h-0.5"></div>
            <Typography
              variant={"h5"}
              className="font-readable font-semibold my-2 w-64 min-w-64 text-center"
            >
              Want to make a booking? You'll need an account
            </Typography>
            <div className="border-b-2 border-gray-300 w-full h-0.5"></div>
          </span>
        </aside>
      </div>
    </section>
  );
};

export default Hero;
