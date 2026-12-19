import Logo from "../common/Logo";
import Button from "../common/Button";
import { Link } from "react-router-dom";

function LandingNavbar() {
  return (
    <nav 
      className="
        flex 
        items-center 
        justify-between 
        px-5
        py-4
        md:px-8
        md:py-6
        max-w-7xl
        mx-auto
      "
    >
      
      <Logo />

      {/* Phones: a way in for people who already have an account. */}
      <Link
        to="/login"
        className="rounded-full px-3 py-2 text-sm font-medium text-zinc-300 transition hover:text-white md:hidden"
      >
        Log in
      </Link>

      <div className="
        hidden
        md:flex
        items-center
        gap-10
        text-sm
        text-zinc-400
      ">

        <a
            href="#why-echo"
            className="hover:text-white transition"
        >
            Why Echo?
        </a>

        <a
            href="#how-it-works"
            className="hover:text-white transition"
        >
            How It Works
        </a>

        <Link to="/register">
          <Button>
            Join Echo
          </Button>
        </Link>

      </div>

    </nav>
  );
}

export default LandingNavbar;