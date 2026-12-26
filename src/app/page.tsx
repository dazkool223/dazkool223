import Preloader from "@/components/Preloader";
import Nav from "@/components/Nav";
import Console from "@/components/Console";
import Hero from "@/components/sections/Hero";
import Readme from "@/components/sections/Readme";
import Worklog from "@/components/sections/Worklog";
import Experiments from "@/components/sections/Experiments";
import Studio from "@/components/sections/Studio";
import Blog from "@/components/sections/Blog";
import Footer from "@/components/sections/Footer";
import { getArticles, formatDate } from "@/lib/articles";
import Marquee from "@/components/Marquee";

export default function Home() {
  const articles = getArticles().map(
    ({ slug, title, date, summary, listed, readingMinutes }) => ({
      slug,
      title,
      date: formatDate(date),
      summary,
      listed,
      readingMinutes,
    })
  );

  return (
    <>
      <Preloader />
      <Nav />
      <Console articles={articles} />
      <main>
        <Hero />
        <Readme />
        <Marquee />
        <Worklog />
        <Experiments />
        <Studio />
        <Blog articles={articles.filter((a) => a.listed)} />
      </main>
      <Footer />
    </>
  );
}
